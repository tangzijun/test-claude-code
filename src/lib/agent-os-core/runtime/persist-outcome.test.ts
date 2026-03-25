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

describe("agent-os-core runtime persistence-free providers", () => {
  it("delegates task creation and run recording through injected providers", async () => {
    const createTask = mock(async () => ({ taskId: "task_1" }));
    const recordRun = mock(async () => undefined);

    const result = await runAgentOsRuntime(baseInput, {
      taskStore: {
        createTask,
      },
      runRecorder: {
        record: recordRun,
      },
    });

    expect(result.executionResult.affectedTaskId).toBe("task_1");
    expect(createTask).toHaveBeenCalledTimes(1);
    expect(recordRun).toHaveBeenCalledTimes(1);
    expect(recordRun.mock.calls[0]?.[0]).toEqual({
      agentId: "agent_1",
      currentContactId: "contact_me",
      outcome: result,
    });
  });
});
