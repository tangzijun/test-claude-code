import { afterEach, describe, expect, it, mock } from "bun:test";

const schema = {
  orgs: {
    id: Symbol("orgs.id"),
  },
  orgMembers: {
    userId: Symbol("orgMembers.userId"),
    orgId: Symbol("orgMembers.orgId"),
    role: Symbol("orgMembers.role"),
  },
};

function createDbMock(selectResults: unknown[]) {
  return {
    select() {
      return {
        from() {
          return {
            innerJoin() {
              return {
                where() {
                  return Promise.resolve(selectResults.shift() ?? []);
                },
              };
            },
            where() {
              return Promise.resolve(selectResults.shift() ?? []);
            },
          };
        },
      };
    },
  };
}

describe("GET /api/orgs/mine", () => {
  afterEach(() => {
    mock.restore();
  });

  it("returns every org membership for the current user", async () => {
    mock.module("@/lib/auth-server", () => ({
      getUser: async () => ({ id: "user-1" }),
    }));
    mock.module("@/lib/db/schema", () => schema);
    mock.module("@/lib/db", () => ({
      db: createDbMock([
        [
          { id: "org-1", name: "Org One", code: "ONE", industry: null, scale: null, role: "member" },
          { id: "org-2", name: "Org Two", code: "TWO", industry: "Tech", scale: "100-499", role: "admin" },
        ],
      ]),
    }));

    const { GET } = await import("@/app/api/orgs/mine/route");
    const response = await GET();

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      orgs: [
        { id: "org-1", name: "Org One", code: "ONE", industry: null, scale: null, role: "member" },
        { id: "org-2", name: "Org Two", code: "TWO", industry: "Tech", scale: "100-499", role: "admin" },
      ],
    });
  });
});
