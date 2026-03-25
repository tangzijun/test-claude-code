import { beforeEach, describe, expect, it, mock } from "bun:test";
import type { MessageRecordPort } from "@/lib/agent-os-application/ports/message-record-port";
import { createDrizzleMessageRecordAdapter } from "@/lib/agent-os-adapters/persistence/drizzle/message-record-drizzle-adapter";

const selectResults: unknown[][] = [];
const insertResults: unknown[] = [];

function createSelectChain(result: unknown[]) {
  const chain = {
    from: mock(() => chain),
    where: mock(() => chain),
    orderBy: mock(() => chain),
    limit: mock(async () => result),
    then: (resolve: (value: unknown[]) => unknown) => Promise.resolve(resolve(result)),
  };

  return chain;
}

const select = mock(() => createSelectChain(selectResults.shift() ?? []));
const values = mock(async (_payload: unknown) => insertResults.shift() ?? undefined);
const insert = mock(() => ({
  values,
}));

function createAdapter(): MessageRecordPort {
  return createDrizzleMessageRecordAdapter({
    select,
    insert,
  } as never);
}

describe("drizzle message record adapter", () => {
  beforeEach(() => {
    selectResults.length = 0;
    insertResults.length = 0;
    select.mockClear();
    insert.mockClear();
    values.mockClear();
  });

  it("creates a conversation when missing and appends user/system messages", async () => {
    selectResults.push([]);
    insertResults.push([{ id: "conversation_1" }], undefined);

    const adapter = createAdapter();

    await adapter.recordInteraction({
      agentId: "agent_1",
      currentContactId: "contact_self",
      userMessage: {
        content: "send the daily summary to Boss at 12:00",
      },
      outcome: {
        intent: {
          type: "task_create",
          goal: "send the daily summary to Boss at 12:00",
        },
        draft: {
          type: "task",
          task: {
            goal: "send the daily summary to Boss at 12:00",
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
          usedToolCapabilityCodes: [],
        },
        truth: {
          state: "created",
          reasonCode: "task_created",
        },
        memorySuggestions: [],
      },
    });

    expect(select).toHaveBeenCalledTimes(1);
    expect(insert).toHaveBeenCalledTimes(2);
    expect(values.mock.calls[0]?.[0]).toEqual({
      agentId: "agent_1",
      contactId: "contact_self",
      status: "active",
      createdBy: null,
    });
    expect(values.mock.calls[1]?.[0]).toEqual([
      {
        agentId: "agent_1",
        conversationId: "conversation_1",
        contactId: "contact_self",
        runId: null,
        role: "user",
        messageType: "text",
        title: null,
        content: "send the daily summary to Boss at 12:00",
        badge: null,
        emphasis: null,
        details: null,
        createdBy: null,
      },
      {
        agentId: "agent_1",
        conversationId: "conversation_1",
        contactId: "contact_self",
        runId: null,
        role: "system",
        messageType: "run_outcome",
        title: null,
        content: "task_created",
        badge: "created",
        emphasis: null,
        details: {
          intentType: "task_create",
          truthState: "created",
        },
        createdBy: null,
      },
    ]);
  });
});
