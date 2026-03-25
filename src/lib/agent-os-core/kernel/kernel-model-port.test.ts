import { describe, expect, it, mock } from "bun:test";
import { buildDraft, decideIntent, postAction } from "@/lib/agent-os-core/kernel";
import type { RuntimeInput } from "@/lib/agent-os-core/contracts/runtime-input";
import type { RuntimeProviders } from "@/lib/agent-os-core/contracts/providers";

const baseInput: RuntimeInput = {
  agent: {
    id: "agent_1",
    status: "active",
    defaultToolCapabilityIds: [],
  },
  persona: {
    identity: "Operations Assistant",
    responsibilities: ["Track updates"],
    focusAreas: ["Operations"],
    rulesSummary: "Be concise.",
  },
  currentContact: {
    id: "contact_me",
    name: "Alice",
    status: "active",
    permissions: ["chat_use_self", "task_create_self"],
  },
  message: {
    content: "send the daily summary to Alice at 12:00",
  },
  memory: {
    agentMemories: [
      {
        id: "memory_1",
        scope: "agent",
        summary: "Agent memory",
        sourceType: "seed",
        createdAt: "2026-03-25T00:00:00.000Z",
      },
    ],
    contactMemories: [
      {
        id: "memory_2",
        scope: "contact",
        contactId: "contact_me",
        summary: "Contact memory",
        sourceType: "seed",
        createdAt: "2026-03-25T00:00:00.000Z",
      },
    ],
  },
  toolCapabilities: [
    {
      id: "tool_1",
      code: "deliver_email",
      kind: "deliver",
      purpose: "Deliver email",
      requiredTargetFields: ["email"],
    },
  ],
  trigger: {
    type: "message",
  },
};

describe("agent-os-core kernel model port", () => {
  it("delegates decide/build/post to an injected kernel model when present", async () => {
    const decideIntentMock = mock(async () => ({
      intentType: "task_create" as const,
      goal: "model goal",
      confidence: 0.9,
    }));
    const buildDraftMock = mock(async () => ({
      draft: {
        type: "task" as const,
        task: {
          goal: "model draft",
          targetContactId: "contact_model",
          requiredToolCapabilityCodes: ["deliver_email"],
        },
      },
    }));
    const postActionMock = mock(async () => ({
      truthHint: {
        state: "created" as const,
        reasonCode: "task_created" as const,
      },
      memorySuggestions: [
        {
          scope: "contact" as const,
          contactId: "contact_me",
          summary: "task_created",
          reasonCode: "task_created" as const,
        },
      ],
    }));

    const providers: Pick<RuntimeProviders, "kernelModel"> = {
      kernelModel: {
        decideIntent: decideIntentMock,
        buildDraft: buildDraftMock,
        postAction: postActionMock,
      },
    };

    const intent = await decideIntent(baseInput, providers);
    const draft = await buildDraft({
      runtimeInput: baseInput,
      intent,
      resolvedContacts: {
        resolutionStatus: "resolved",
        targets: [{ id: "contact_me", name: "Alice" }],
      },
      providers,
    });
    const postActionResult = await postAction({
      runtimeInput: baseInput,
      intent,
      draft,
      executionResult: {
        status: "completed",
        summaryCode: "task_created",
        affectedTaskId: "task_1",
        affectedContactId: "contact_me",
        usedToolCapabilityCodes: ["deliver_email"],
      },
      providers,
    });

    expect(intent).toEqual({
      type: "task_create",
      goal: "model goal",
    });
    expect(draft).toEqual({
      type: "task",
      task: {
        goal: "model draft",
        targetContactId: "contact_model",
        requiredToolCapabilityCodes: ["deliver_email"],
      },
    });
    expect(postActionResult.truthHint?.reasonCode).toBe("task_created");
    expect(postActionResult.memorySuggestions).toHaveLength(1);

    expect(decideIntentMock).toHaveBeenCalledTimes(1);
    expect(buildDraftMock).toHaveBeenCalledTimes(1);
    expect(postActionMock).toHaveBeenCalledTimes(1);
  });
});
