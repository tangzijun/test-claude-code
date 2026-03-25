import { describe, expect, it, mock } from "bun:test";
import { runAgentOsRuntime } from "@/lib/agent-os-core/runtime";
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

describe("agent-os-core memory sink", () => {
  it("persists memory suggestions through an injected sink", async () => {
    const writeSuggestions = mock(async () => undefined);

    await runAgentOsRuntime(baseInput, {
      memorySink: {
        writeSuggestions,
      },
      taskStore: {
        async createTask() {
          return { taskId: "task_1" };
        },
      },
    });

    expect(writeSuggestions).toHaveBeenCalledTimes(1);
    expect(writeSuggestions.mock.calls[0]?.[0]).toEqual({
      agentId: "agent_1",
      currentContactId: "contact_me",
      suggestions: [
        {
          scope: "contact",
          contactId: "contact_me",
          summary: "task_created",
          reasonCode: "task_created",
        },
      ],
    });
  });
});
