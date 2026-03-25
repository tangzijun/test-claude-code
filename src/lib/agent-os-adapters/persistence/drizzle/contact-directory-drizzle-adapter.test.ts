import { beforeEach, describe, expect, it, mock } from "bun:test";
import type { ContactDirectoryPort } from "@/lib/agent-os-application/ports/contact-directory-port";
import { createDrizzleContactDirectoryAdapter } from "@/lib/agent-os-adapters/persistence/drizzle/contact-directory-drizzle-adapter";

const selectResults: unknown[][] = [];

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

function createAdapter(): ContactDirectoryPort {
  return createDrizzleContactDirectoryAdapter({
    select,
  } as never);
}

describe("drizzle contact directory adapter", () => {
  beforeEach(() => {
    selectResults.length = 0;
    select.mockClear();
  });

  it("returns matched contacts as resolved target contacts", async () => {
    selectResults.push([
      {
        id: "contact_1",
        name: "Boss",
        status: "active",
        metadata: {
          email: "boss@example.com",
          phone: "13800000000",
          externalIds: {
            wechat: "wx_boss",
          },
        },
      },
      {
        id: "contact_2",
        name: "Boss",
        status: "blocked",
        metadata: null,
      },
    ]);

    const adapter = createAdapter();

    await expect(
      adapter.findByName({
        agentId: "agent_1",
        query: "Boss",
      })
    ).resolves.toEqual([
      {
        id: "contact_1",
        name: "Boss",
        status: "active",
        channels: {
          email: "boss@example.com",
          phone: "13800000000",
          externalIds: {
            wechat: "wx_boss",
          },
        },
        metadata: {
          email: "boss@example.com",
          phone: "13800000000",
          externalIds: {
            wechat: "wx_boss",
          },
        },
      },
      {
        id: "contact_2",
        name: "Boss",
        status: "blocked",
        channels: {},
        metadata: undefined,
      },
    ]);
  });
});
