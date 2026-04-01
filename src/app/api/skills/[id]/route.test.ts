import { afterEach, describe, expect, it, mock } from "bun:test";

const schema = {
  skills: {
    id: Symbol("skills.id"),
  },
};

function createDbMock(selectResults: unknown[]) {
  return {
    select() {
      return {
        from() {
          return {
            where() {
              return Promise.resolve(selectResults.shift() ?? []);
            },
          };
        },
      };
    },
    update() {
      return {
        set() {
          return {
            where() {
              return Promise.resolve();
            },
          };
        },
      };
    },
    delete() {
      return {
        where() {
          return Promise.resolve();
        },
      };
    },
  };
}

function installCommonMocks({
  selectResults,
  membershipRole = "member",
}: {
  selectResults: unknown[];
  membershipRole?: "owner" | "admin" | "agent_admin" | "member";
}) {
  mock.module("@/lib/auth-server", () => ({
    getUser: async () => ({ id: "user-1" }),
  }));
  mock.module("@/lib/org-member", () => ({
    requireOrgMember: async () => ({ orgId: "org-1", role: membershipRole }),
    hasAgentManagePermission: (role: string) =>
      role === "owner" || role === "admin" || role === "agent_admin",
  }));
  mock.module("@/lib/db/schema", () => schema);
  mock.module("@/lib/db", () => ({
    db: createDbMock(selectResults),
  }));
  mock.module("@/lib/skills/filesystem", () => ({
    createSkillDirectory: async () => undefined,
    writeSkillMd: async () => undefined,
    writeSkillMdRaw: async () => undefined,
    readSkillMdRaw: async () => null,
    deleteSkillDirectory: async () => undefined,
  }));
  mock.module("@/lib/skills/config", () => ({
    getSkillDir: () => "/tmp/skill",
  }));
  mock.module("@/lib/skills/parser", () => ({
    parseSkillMd: () => ({
      metadata: { name: "Agent", description: "", category: "assistant" },
      instructions: "system prompt",
    }),
  }));
  mock.module("@/lib/skills/versioning", () => ({
    saveSkillVersion: async () => undefined,
  }));
}

describe("/api/skills/[id]", () => {
  afterEach(() => {
    mock.restore();
  });

  it("GET requires an explicit orgId query parameter", async () => {
    installCommonMocks({ selectResults: [] });

    const { GET } = await import("@/app/api/skills/[id]/route");
    const response = await GET(new Request("http://localhost/api/skills/skill-1"), {
      params: Promise.resolve({ id: "skill-1" }),
    });

    expect(response.status).toBe(400);
  });

  it("GET returns an org-owned skill to any org member", async () => {
    installCommonMocks({
      selectResults: [[{ id: "skill-1", orgId: "org-1", name: "Agent" }]],
    });

    const { GET } = await import("@/app/api/skills/[id]/route");
    const response = await GET(
      new Request("http://localhost/api/skills/skill-1?orgId=org-1"),
      {
        params: Promise.resolve({ id: "skill-1" }),
      }
    );

    expect(response.status).toBe(200);
  });

  it("PUT rejects members without agent management permission", async () => {
    installCommonMocks({
      selectResults: [[{ id: "skill-1", orgId: "org-1", name: "Agent" }]],
      membershipRole: "member",
    });

    const { PUT } = await import("@/app/api/skills/[id]/route");
    const response = await PUT(
      new Request("http://localhost/api/skills/skill-1", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orgId: "org-1", name: "Agent", description: "", systemPrompt: "x" }),
      }),
      {
        params: Promise.resolve({ id: "skill-1" }),
      }
    );

    expect(response.status).toBe(403);
  });
});
