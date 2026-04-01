import { afterEach, describe, expect, it, mock } from "bun:test";

function createDbMock(selectResults: unknown[]) {
  return {
    select() {
      return {
        from() {
          return {
            where() {
              const result = Promise.resolve(selectResults.shift() ?? []);
              return {
                limit() {
                  return result;
                },
                orderBy() {
                  return result;
                },
                then(resolve: (value: unknown) => unknown) {
                  return result.then(resolve);
                },
              };
            },
          };
        },
      };
    },
  };
}

describe("org-member helpers", () => {
  afterEach(() => {
    mock.restore();
  });

  it("loads the membership for an explicit org instead of inferring a single org", async () => {
    mock.module("@/lib/db", () => ({
      db: createDbMock([[{ orgId: "org-2", role: "agent_admin" }]]),
    }));
    mock.module("@/lib/db/schema", () => ({
      orgMembers: {
        orgId: Symbol("orgId"),
        userId: Symbol("userId"),
        role: Symbol("role"),
      },
    }));

    const { getOrgMembership } = await import("@/lib/org-member");

    await expect(getOrgMembership("user-1", "org-2")).resolves.toEqual({
      orgId: "org-2",
      role: "agent_admin",
    });
  });

  it("lists every org membership for a user", async () => {
    mock.module("@/lib/db", () => ({
      db: createDbMock([
        [
          { orgId: "org-1", role: "member" },
          { orgId: "org-2", role: "admin" },
        ],
      ]),
    }));
    mock.module("@/lib/db/schema", () => ({
      orgMembers: {
        orgId: Symbol("orgId"),
        userId: Symbol("userId"),
        role: Symbol("role"),
      },
    }));

    const { listOrgMemberships } = await import("@/lib/org-member");

    await expect(listOrgMemberships("user-1")).resolves.toHaveLength(2);
  });

  it("grants agent management only to owner, admin, and agent_admin", async () => {
    const { hasAgentManagePermission } = await import("@/lib/org-member");

    expect(hasAgentManagePermission("owner")).toBe(true);
    expect(hasAgentManagePermission("admin")).toBe(true);
    expect(hasAgentManagePermission("agent_admin")).toBe(true);
    expect(hasAgentManagePermission("member")).toBe(false);
  });

  it("throws when the user is not a member of the route org", async () => {
    mock.module("@/lib/db", () => ({
      db: createDbMock([[]]),
    }));
    mock.module("@/lib/db/schema", () => ({
      orgMembers: {
        orgId: Symbol("orgId"),
        userId: Symbol("userId"),
        role: Symbol("role"),
      },
    }));

    const { requireOrgMember } = await import("@/lib/org-member");

    await expect(requireOrgMember("user-1", "org-9")).rejects.toThrow(
      "Forbidden"
    );
  });
});
