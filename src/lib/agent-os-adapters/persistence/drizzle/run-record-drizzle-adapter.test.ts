import { beforeEach, describe, expect, it, mock } from "bun:test";
import type { RunRecordPort } from "@/lib/agent-os-application/ports/run-record-port";
import { createDrizzleRunRecordAdapter } from "@/lib/agent-os-adapters/persistence/drizzle/run-record-drizzle-adapter";

const values = mock(async (_payload: unknown) => undefined);
const insert = mock(() => ({
  values,
}));

function createAdapter(): RunRecordPort {
  return createDrizzleRunRecordAdapter({
    insert,
  } as never);
}

describe("drizzle run record adapter", () => {
  beforeEach(() => {
    insert.mockClear();
    values.mockClear();
  });

  it("records run outcomes into the current run schema", async () => {
    const adapter = createAdapter();

    await adapter.record({
      agentId: "agent_1",
      currentContactId: "contact_self",
      outcome: {
        intent: {
          type: "task_create",
          goal: "send the daily summary",
        },
        draft: {
          type: "task",
          task: {
            goal: "send the daily summary",
            schedule: "daily@12:00",
            targetContactId: "contact_boss",
            requiredToolCapabilityCodes: ["email.send"],
          },
        },
        executionResult: {
          status: "completed",
          summaryCode: "task_created",
          affectedTaskId: "task_1",
          affectedContactId: "contact_boss",
          usedToolCapabilityCodes: ["email.send"],
        },
        truth: {
          state: "created",
          reasonCode: "task_created",
        },
        memorySuggestions: [],
      },
    });

    expect(insert).toHaveBeenCalledTimes(1);
    expect(values.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({
        agentId: "agent_1",
        contactId: "contact_self",
        taskId: "task_1",
        triggerType: "message",
        status: "completed",
        truthState: "created",
        intentType: "task_create",
        draftType: "task",
        inputSummary: "send the daily summary",
        resultSummary: "task_created",
        resultPayload: {
          affectedContactId: "contact_boss",
          usedToolCapabilityCodes: ["email.send"],
        },
        errorCode: null,
        errorMessage: null,
        triggeredBy: null,
      })
    );
    expect(values.mock.calls[0]?.[0]?.startedAt).toBeInstanceOf(Date);
    expect(values.mock.calls[0]?.[0]?.finishedAt).toBeInstanceOf(Date);
  });
});
