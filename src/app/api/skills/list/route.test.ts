import { afterEach, describe, expect, it, mock } from "bun:test";

const schema = {
  skills: {
    id: Symbol("skills.id"),
    orgId: Symbol("skills.orgId"),
    userId: Symbol("skills.userId"),
    name: Symbol("skills.name"),
    category: Symbol("skills.category"),
    description: Symbol("skills.description"),
    model: Symbol("skills.model"),
    avatarId: Symbol("skills.avatarId"),
    jobTitle: Symbol("skills.jobTitle"),
    enabled: Symbol("skills.enabled"),
    createdAt: Symbol("skills.createdAt"),
  },
  user: {
    id: Symbol("user.id"),
    name: Symbol("user.name"),
  },
};

function createDbMock(result: unknown[]) {
  return {
    select() {
      return {
        from() {
          return {
            leftJoin() {
              return {
                where() {
                  return {
                    orderBy() {
                      return Promise.resolve(result);
                    },
                  };
                },
              };
            },
          };
        },
      };
    },
  };
}

describe("GET /api/skills/list", () => {
  afterEach(() => {
    mock.restore();
  });

  it("returns creator name for org-scoped home cards", async () => {
    mock.module("@/lib/auth-server", () => ({
      getUser: async () => ({ id: "user-1" }),
    }));
    mock.module("@/lib/org-member", () => ({
      requireOrgMember: async () => ({ orgId: "org-1", role: "member" }),
    }));
    mock.module("@/lib/db/schema", () => schema);
    mock.module("@/lib/db", () => ({
      db: createDbMock([
        {
          id: "skill-1",
          orgId: "org-1",
          name: "Agent One",
          category: "分析",
          description: "desc",
          model: "model-1",
          avatarId: "avatar-1",
          jobTitle: "job-1",
          creatorName: "张三",
        },
      ]),
    }));

    const { GET } = await import("@/app/api/skills/list/route");
    const response = await GET(
      new Request("http://localhost/api/skills/list?orgId=org-1")
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual([
      {
        id: "skill-1",
        orgId: "org-1",
        name: "Agent One",
        category: "分析",
        description: "desc",
        model: "model-1",
        avatarId: "avatar-1",
        jobTitle: "job-1",
        creatorName: "张三",
      },
    ]);
  });
});
