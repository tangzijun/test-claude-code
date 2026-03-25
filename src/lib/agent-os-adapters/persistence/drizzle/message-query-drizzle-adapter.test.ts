import { beforeEach, describe, expect, it, mock } from "bun:test";
import type { MessageQueryPort } from "@/lib/agent-os-application/ports/message-query-port";
import { createDrizzleMessageQueryAdapter } from "@/lib/agent-os-adapters/persistence/drizzle/message-query-drizzle-adapter";

const selectResults: unknown[][] = [];

function createSelectChain(result: unknown[]) {
  const chain = {
    from: mock(() => chain),
    where: mock(() => chain),
    orderBy: mock(async () => result),
    then: (resolve: (value: unknown[]) => unknown) => Promise.resolve(resolve(result)),
  };

  return chain;
}

const select = mock(() => createSelectChain(selectResults.shift() ?? []));

function createAdapter(): MessageQueryPort {
  return createDrizzleMessageQueryAdapter({
    select,
  } as never);
}

describe("drizzle message query adapter", () => {
  beforeEach(() => {
    selectResults.length = 0;
    select.mockClear();
  });

  it("lists contact messages ordered by creation time", async () => {
    selectResults.push([
      {
        role: "user",
        content: "hello",
        messageType: "text",
        createdAt: new Date("2026-03-25T00:00:00.000Z"),
      },
      {
        role: "system",
        content: "task_created",
        messageType: "run_outcome",
        createdAt: new Date("2026-03-25T00:01:00.000Z"),
      },
    ]);

    const adapter = createAdapter();

    await expect(
      adapter.listMessages({
        agentId: "agent_1",
        currentContactId: "contact_1",
      })
    ).resolves.toEqual([
      {
        role: "user",
        content: "hello",
        messageType: "text",
        createdAt: "2026-03-25T00:00:00.000Z",
      },
      {
        role: "system",
        content: "task_created",
        messageType: "run_outcome",
        createdAt: "2026-03-25T00:01:00.000Z",
      },
    ]);
  });
});
