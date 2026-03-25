import { beforeEach, describe, expect, it, mock } from "bun:test";
import type { TaskCommandPort } from "@/lib/agent-os-application/ports/task-command-port";
import { createDrizzleTaskCommandAdapter } from "@/lib/agent-os-adapters/persistence/drizzle/task-command-drizzle-adapter";

const insertResults: unknown[] = [];

const values = mock(async (payload: unknown) => insertResults.shift() ?? [{ id: "task_1" }]);
const insert = mock(() => ({
  values,
}));

function createAdapter(): TaskCommandPort {
  return createDrizzleTaskCommandAdapter({
    insert,
  } as never);
}

describe("drizzle task command adapter", () => {
  beforeEach(() => {
    insertResults.length = 0;
    insert.mockClear();
    values.mockClear();
  });

  it("creates tasks by mapping task drafts into the current schema", async () => {
    insertResults.push([{ id: "task_42" }]);

    const adapter = createAdapter();

    await expect(
      adapter.createTask({
        agentId: "agent_1",
        currentContactId: "contact_self",
        draft: {
          goal: "send the daily summary to Boss at 12:00",
          schedule: "daily@12:00",
          targetContactId: "contact_boss",
          requiredToolCapabilityCodes: ["email.send"],
        },
      })
    ).resolves.toEqual({ taskId: "task_42" });

    expect(insert).toHaveBeenCalledTimes(1);
    expect(values.mock.calls[0]?.[0]).toEqual({
      agentId: "agent_1",
      status: "active",
      taskType: "agent_os_task",
      goal: "send the daily summary to Boss at 12:00",
      scheduleType: "custom",
      scheduleConfig: { expression: "daily@12:00" },
      targetAudience: {
        type: "contact",
        contactId: "contact_boss",
      },
      deliveryChannel: "email",
      contentScope: [],
      toolRequirements: ["email.send"],
      createdBy: null,
      updatedBy: null,
    });
  });
});
