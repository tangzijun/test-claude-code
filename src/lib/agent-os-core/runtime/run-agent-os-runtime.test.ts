import { describe, expect, it, mock } from "bun:test";
import { runAgentOsRuntime } from "@/lib/agent-os-core/runtime";
import type { RuntimeInput } from "@/lib/agent-os-core/contracts/runtime-input";

const baseInput: RuntimeInput = {
  agent: {
    id: "agent_1",
    status: "active",
    name: "Ops Assistant",
    defaultToolCapabilityIds: [],
  },
  persona: {
    identity: "Operations Assistant",
    responsibilities: ["Track updates"],
    focusAreas: ["Operations"],
    rulesSummary: "Be concise and precise.",
    memoryPreferences: {
      retain: ["stable preferences"],
    },
  },
  currentContact: {
    id: "contact_me",
    name: "Alice",
    status: "active",
    permissions: ["chat_use_self", "task_create_self"],
    notes: "Current contact",
  },
  message: {
    content: "hello",
  },
  memory: {
    agentMemories: [],
    contactMemories: [],
  },
  toolCapabilities: [],
  trigger: {
    type: "message",
  },
};

describe("agent-os-core runtime", () => {
  it("returns understood truth for a plain conversational message", async () => {
    const result = await runAgentOsRuntime(baseInput);

    expect(result.intent.type).toBe("conversation");
    expect(result.executionResult.status).toBe("completed");
    expect(result.truth.state).toBe("understood");
    expect(result.truth.reasonCode).toBe("conversation_understood");
    expect(result.memorySuggestions).toEqual([]);
  });

  it("blocks runtime when the agent is inactive", async () => {
    const result = await runAgentOsRuntime({
      ...baseInput,
      agent: {
        ...baseInput.agent,
        status: "inactive",
      },
    });

    expect(result.executionResult.status).toBe("blocked");
    expect(result.truth.state).toBe("incomplete");
    expect(result.truth.reasonCode).toBe("agent_inactive");
  });

  it("blocks runtime when the current contact is blocked", async () => {
    const result = await runAgentOsRuntime({
      ...baseInput,
      currentContact: {
        ...baseInput.currentContact,
        status: "blocked",
      },
    });

    expect(result.executionResult.status).toBe("blocked");
    expect(result.truth.state).toBe("incomplete");
    expect(result.truth.reasonCode).toBe("current_contact_blocked");
  });

  it("blocks requests that target other contacts without permission", async () => {
    const result = await runAgentOsRuntime({
      ...baseInput,
      message: {
        content: "send the daily summary to Bob at 12:00",
      },
      currentContact: {
        ...baseInput.currentContact,
        permissions: ["chat_use_self", "task_create_self"],
      },
    });

    expect(result.intent.type).toBe("task_create");
    expect(result.executionResult.status).toBe("blocked");
    expect(result.truth.state).toBe("incomplete");
    expect(result.truth.reasonCode).toBe("contact_target_forbidden");
  });

  it("creates a task when the request targets the current contact", async () => {
    const result = await runAgentOsRuntime({
      ...baseInput,
      message: {
        content: "send the daily summary to Alice at 12:00",
      },
    });

    expect(result.intent.type).toBe("task_create");
    expect(result.draft.type).toBe("task");
    expect(result.draft.type === "task" && result.draft.task.targetContactId).toBe(
      "contact:alice"
    );
    expect(result.executionResult.status).toBe("completed");
    expect(result.truth.state).toBe("created");
    expect(result.truth.reasonCode).toBe("task_created");
  });

  it("awaits clarification when a task request has no resolvable target contact", async () => {
    const result = await runAgentOsRuntime({
      ...baseInput,
      message: {
        content: "send the daily summary at 12:00",
      },
    });

    expect(result.intent.type).toBe("task_create");
    expect(result.resolvedContacts?.resolutionStatus).toBe("not_found");
    expect(result.executionResult.status).toBe("awaiting_clarification");
    expect(result.truth.state).toBe("incomplete");
    expect(result.truth.reasonCode).toBe("target_contact_missing");
  });

  it("awaits clarification when target contact resolution is ambiguous", async () => {
    const result = await runAgentOsRuntime({
      ...baseInput,
      currentContact: {
        ...baseInput.currentContact,
        permissions: [
          "chat_use_self",
          "task_create_self",
          "target_other_contacts",
          "view_other_contacts",
        ],
      },
      message: {
        content: "send the daily summary to TeamLead at 12:00",
      },
    });

    expect(result.resolvedContacts?.resolutionStatus).toBe("ambiguous");
    expect(result.executionResult.status).toBe("awaiting_clarification");
    expect(result.truth.reasonCode).toBe("target_contact_ambiguous");
  });

  it("awaits clarification when target contact is missing required delivery fields", async () => {
    const result = await runAgentOsRuntime({
      ...baseInput,
      currentContact: {
        ...baseInput.currentContact,
        permissions: [
          "chat_use_self",
          "task_create_self",
          "target_other_contacts",
        ],
      },
      message: {
        content: "send the daily summary to CEO at 12:00",
      },
    });

    expect(result.resolvedContacts?.resolutionStatus).toBe("incomplete");
    expect(result.resolvedContacts?.missingRequirements).toEqual(["email"]);
    expect(result.executionResult.status).toBe("awaiting_clarification");
    expect(result.truth.reasonCode).toBe("target_contact_incomplete");
  });

  it("allows injected providers to override default contact resolution", async () => {
    const result = await runAgentOsRuntime(
      {
        ...baseInput,
        currentContact: {
          ...baseInput.currentContact,
          permissions: [
            "chat_use_self",
            "task_create_self",
            "target_other_contacts",
          ],
        },
        message: {
          content: "send the daily summary to TeamLead at 12:00",
        },
      },
      {
        contactDirectory: {
          async findByName() {
            return [
              {
                id: "contact:teamlead:primary",
                name: "TeamLead",
                status: "active",
                channels: {
                  email: "lead@example.com",
                },
              },
            ];
          },
        },
      }
    );

    expect(result.resolvedContacts?.resolutionStatus).toBe("resolved");
    expect(result.resolvedContacts?.targets).toEqual([
      { id: "contact:teamlead:primary", name: "TeamLead" },
    ]);
    expect(result.executionResult.status).toBe("completed");
    expect(result.truth.reasonCode).toBe("task_created");
  });

  it("uses an injected kernel model port when present", async () => {
    const decideIntentMock = mock(async () => ({
      intentType: "task_create" as const,
      goal: "model goal",
    }));
    const buildDraftMock = mock(async () => ({
      draft: {
        type: "task" as const,
        task: {
          goal: "model draft",
          targetContactId: "contact:alice",
          requiredToolCapabilityCodes: [],
        },
      },
    }));
    const postActionMock = mock(async () => ({
      truthHint: {
        state: "created" as const,
        reasonCode: "task_created" as const,
      },
      memorySuggestions: [],
    }));

    const result = await runAgentOsRuntime(
      {
        ...baseInput,
        message: {
          content: "send the summary to Alice",
        },
      },
      {
        kernelModel: {
          decideIntent: decideIntentMock,
          buildDraft: buildDraftMock,
          postAction: postActionMock,
        },
        contactDirectory: {
          async findByName() {
            return [
              {
                id: "contact:alice",
                name: "Alice",
                status: "active",
                channels: {
                  email: "alice@example.com",
                },
              },
            ];
          },
        },
      }
    );

    expect(decideIntentMock).toHaveBeenCalledTimes(1);
    expect(buildDraftMock).toHaveBeenCalledTimes(1);
    expect(postActionMock).toHaveBeenCalledTimes(1);
    expect(result.intent.type).toBe("task_create");
    expect(result.truth.reasonCode).toBe("task_created");
  });

  it("records contact resolution outcomes through observability providers", async () => {
    const recordContactResolutionOutcome = mock(() => undefined);

    await runAgentOsRuntime(
      {
        ...baseInput,
        currentContact: {
          ...baseInput.currentContact,
          permissions: [
            "chat_use_self",
            "task_create_self",
            "target_other_contacts",
          ],
        },
        message: {
          content: "send the daily summary to TeamLead at 12:00",
        },
      },
      {
        contactDirectory: {
          async findByName() {
            return [
              {
                id: "contact:teamlead:primary",
                name: "TeamLead",
                status: "active",
                channels: {
                  email: "lead@example.com",
                },
              },
            ];
          },
        },
        observability: {
          recordContactResolutionOutcome,
          recordRuntimeBlocked() {
            return undefined;
          },
        },
      }
    );

    expect(recordContactResolutionOutcome).toHaveBeenCalledTimes(1);
    expect(recordContactResolutionOutcome.mock.calls[0]?.[0]).toEqual({
      currentContactId: "contact_me",
      intentType: "task_create",
      resolutionStatus: "resolved",
      targets: [{ id: "contact:teamlead:primary", name: "TeamLead" }],
    });
  });

  it("records blocked runtime outcomes through observability providers", async () => {
    const recordRuntimeBlocked = mock(() => undefined);

    await runAgentOsRuntime(
      {
        ...baseInput,
        message: {
          content: "send the daily summary to Bob at 12:00",
        },
        currentContact: {
          ...baseInput.currentContact,
          permissions: ["chat_use_self", "task_create_self"],
        },
      },
      {
        observability: {
          recordContactResolutionOutcome() {
            return undefined;
          },
          recordRuntimeBlocked,
        },
      }
    );

    expect(recordRuntimeBlocked).toHaveBeenCalledTimes(1);
    expect(recordRuntimeBlocked.mock.calls[0]?.[0]).toEqual({
      agentId: "agent_1",
      currentContactId: "contact_me",
      intentType: "task_create",
      reasonCode: "contact_target_forbidden",
      runStatus: "blocked",
    });
  });

});
