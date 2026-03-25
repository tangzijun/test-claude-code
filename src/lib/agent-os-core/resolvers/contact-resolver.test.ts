import { describe, expect, it } from "bun:test";
import { resolveContacts } from "@/lib/agent-os-core/resolvers/contact-resolver";
import type { RuntimeInput } from "@/lib/agent-os-core/contracts/runtime-input";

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
  },
  currentContact: {
    id: "contact_me",
    name: "Alice",
    status: "active",
    permissions: ["chat_use_self", "task_create_self"],
  },
  message: {
    content: "send the daily summary to Bob at 12:00",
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

describe("agent-os-core contact resolver", () => {
  it("returns not_found when task creation requests do not include a resolvable target", async () => {
    const result = await resolveContacts({
      runtimeInput: {
        ...baseInput,
        message: {
          content: "send the daily summary at 12:00",
        },
      },
      intent: {
        type: "task_create",
        goal: "send the daily summary at 12:00",
      },
    });

    expect(result).toEqual({
      resolutionStatus: "not_found",
      targets: [],
    });
  });

  it("returns ambiguous when multiple contacts match the requested target", async () => {
    const result = await resolveContacts({
      runtimeInput: {
        ...baseInput,
        message: {
          content: "send the daily summary to TeamLead at 12:00",
        },
      },
      intent: {
        type: "task_create",
        goal: "send the daily summary to TeamLead at 12:00",
      },
    });

    expect(result).toEqual({
      resolutionStatus: "ambiguous",
      targets: [
        { id: "contact:teamlead:1", name: "TeamLead" },
        { id: "contact:teamlead:2", name: "TeamLead" },
      ],
    });
  });

  it("returns incomplete when the target contact is found but missing required fields", async () => {
    const result = await resolveContacts({
      runtimeInput: {
        ...baseInput,
        message: {
          content: "send the daily summary to CEO at 12:00",
        },
      },
      intent: {
        type: "task_create",
        goal: "send the daily summary to CEO at 12:00",
      },
    });

    expect(result).toEqual({
      resolutionStatus: "incomplete",
      targets: [{ id: "contact:ceo", name: "CEO" }],
      missingRequirements: ["email"],
    });
  });

  it("uses an injected contact directory provider when available", async () => {
    const result = await resolveContacts({
      runtimeInput: {
        ...baseInput,
        message: {
          content: "send the daily summary to TeamLead at 12:00",
        },
      },
      intent: {
        type: "task_create",
        goal: "send the daily summary to TeamLead at 12:00",
      },
      providers: {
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
      },
    });

    expect(result).toEqual({
      resolutionStatus: "resolved",
      targets: [{ id: "contact:teamlead:primary", name: "TeamLead" }],
    });
  });

  it("does not resolve lowercase verb phrases as synthetic fallback contacts", async () => {
    const result = await resolveContacts({
      runtimeInput: {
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
          content:
            "Please create a daily 12:00 reminder task for me to send the report.",
        },
      },
      intent: {
        type: "task_create",
        goal: "Please create a daily 12:00 reminder task for me to send the report.",
      },
    });

    expect(result).toEqual({
      resolutionStatus: "not_found",
      targets: [],
    });
  });
});
