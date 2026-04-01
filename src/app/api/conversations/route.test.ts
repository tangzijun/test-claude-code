import { afterEach, describe, expect, it, mock } from "bun:test";

const schema = {
  conversations: Symbol("conversations"),
  skills: {
    id: Symbol("skills.id"),
  },
};

type InsertCall = {
  table: symbol;
  value: Record<string, unknown>;
};

function createDbMock({
  selectResults,
  insertCalls,
}: {
  selectResults: unknown[];
  insertCalls: InsertCall[];
}) {
  const makeResultChain = () => {
    const result = Promise.resolve(selectResults.shift() ?? []);
    return {
      then(resolve: (value: unknown) => unknown) {
        return result.then(resolve);
      },
      orderBy() {
        return this;
      },
      limit() {
        return result;
      },
    };
  };

  return {
    select() {
      return {
        from() {
          return {
            leftJoin() {
              return {
                where() {
                  return makeResultChain();
                },
              };
            },
            where() {
              return makeResultChain();
            },
          };
        },
      };
    },
    insert(table: symbol) {
      return {
        values(value: Record<string, unknown>) {
          insertCalls.push({ table, value });
          return Promise.resolve();
        },
      };
    },
  };
}

function installBaseMocks({
  selectResults,
  insertCalls,
}: {
  selectResults: unknown[];
  insertCalls: InsertCall[];
}) {
  mock.module("@/lib/auth-server", () => ({
    getUser: async () => ({ id: "user-1" }),
  }));
  mock.module("@/lib/org-member", () => ({
    requireOrgMember: async () => ({
      orgId: "org-1",
      role: "member",
    }),
  }));
  mock.module("@/lib/db", () => ({
    db: createDbMock({ selectResults, insertCalls }),
  }));
  mock.module("@/lib/db/schema", () => schema);
}

describe("POST /api/conversations", () => {
  afterEach(() => {
    mock.restore();
  });

  it("rejects requests without both orgId and agentId", async () => {
    installBaseMocks({ selectResults: [], insertCalls: [] });

    const { POST } = await import("@/app/api/conversations/route");

    const response = await POST(
      new Request("http://localhost/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orgId: "org-1" }),
      })
    );

    expect(response.status).toBe(400);
  });

  it("rejects when the chosen agent does not belong to the route org", async () => {
    const insertCalls: InsertCall[] = [];
    installBaseMocks({
      selectResults: [[{ id: "agent-1", orgId: "org-2", model: "gpt-4o" }]],
      insertCalls,
    });

    const { POST } = await import("@/app/api/conversations/route");

    const response = await POST(
      new Request("http://localhost/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orgId: "org-1", agentId: "agent-1" }),
      })
    );

    expect(response.status).toBe(404);
    expect(insertCalls).toHaveLength(0);
  });

  it("creates a conversation with orgId and agentId when the agent belongs to the org", async () => {
    const insertCalls: InsertCall[] = [];
    installBaseMocks({
      selectResults: [
        [{ id: "agent-1", orgId: "org-1", model: "anthropic/claude-haiku-4-5" }],
        [
          {
            id: "conv-1",
            orgId: "org-1",
            agentId: "agent-1",
            userId: "user-1",
          },
        ],
      ],
      insertCalls,
    });

    const { POST } = await import("@/app/api/conversations/route");

    const response = await POST(
      new Request("http://localhost/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orgId: "org-1", agentId: "agent-1" }),
      })
    );

    expect(response.status).toBe(200);
    expect(insertCalls[0]).toEqual({
      table: schema.conversations,
      value: expect.objectContaining({
        userId: "user-1",
        orgId: "org-1",
        agentId: "agent-1",
      }),
    });
  });
});

describe("GET /api/conversations", () => {
  afterEach(() => {
    mock.restore();
  });

  it("rejects requests without orgId", async () => {
    installBaseMocks({ selectResults: [], insertCalls: [] });

    const { GET } = await import("@/app/api/conversations/route");

    const response = await GET(
      new Request("http://localhost/api/conversations")
    );

    expect(response.status).toBe(400);
  });

  it("lists conversations under the explicit org and agent context", async () => {
    const membershipCalls: string[] = [];
    mock.module("@/lib/auth-server", () => ({
      getUser: async () => ({ id: "user-1" }),
    }));
    mock.module("@/lib/org-member", () => ({
      requireOrgMember: async (_userId: string, orgId: string) => {
        membershipCalls.push(orgId);
        return { orgId, role: "member" };
      },
    }));
    mock.module("@/lib/db", () => ({
      db: createDbMock({
        selectResults: [[{ id: "conv-1", title: "Q1 复盘", agentId: "agent-1" }]],
        insertCalls: [],
      }),
    }));
    mock.module("@/lib/db/schema", () => schema);

    const { GET } = await import("@/app/api/conversations/route");

    const response = await GET(
      new Request(
        "http://localhost/api/conversations?orgId=org-1&agentId=agent-1&limit=1"
      )
    );

    expect(response.status).toBe(200);
    expect(membershipCalls).toEqual(["org-1"]);
    expect(await response.json()).toEqual([
      { id: "conv-1", title: "Q1 复盘", agentId: "agent-1" },
    ]);
  });
});
