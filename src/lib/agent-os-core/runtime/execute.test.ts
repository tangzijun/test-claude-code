import { describe, expect, it } from "bun:test";
import { execute } from "@/lib/agent-os-core/runtime/execute";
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
    content: "send the daily summary to Alice at 12:00",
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

describe("agent-os-core runtime execute", () => {
  it("delegates task execution to the draft executor result", async () => {
    const result = await execute({
      runtimeInput: baseInput,
      intent: {
        type: "task_create",
        goal: "send the daily summary to Alice at 12:00",
      },
      draft: {
        type: "task",
        task: {
          goal: "send the daily summary to Alice at 12:00",
          targetContactId: "contact:alice",
          requiredToolCapabilityCodes: ["deliver_email"],
        },
      },
      resolvedContacts: {
        resolutionStatus: "resolved",
        targets: [{ id: "contact:alice", name: "Alice" }],
      },
      policyResult: {
        allowed: true,
      },
    });

    expect(result.usedToolCapabilityCodes).toEqual(["deliver_email"]);
    expect(result.affectedContactId).toBe("contact:alice");
  });
});
