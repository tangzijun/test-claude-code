import { afterEach, describe, expect, it, mock } from "bun:test";

const schema = {
  skills: Symbol("skills"),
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
  return {
    insert(table: symbol) {
      return {
        values(value: Record<string, unknown>) {
          insertCalls.push({ table, value });
          return Promise.resolve();
        },
      };
    },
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
  };
}

describe("POST /api/skills", () => {
  afterEach(() => {
    mock.restore();
  });

  it("rejects skill creation without an explicit orgId", async () => {
    mock.module("@/lib/auth-server", () => ({
      getUser: async () => ({ id: "user-1" }),
    }));
    mock.module("@/lib/org-member", () => ({
      requireOrgMember: async () => ({ orgId: "org-1", role: "agent_admin" }),
      hasAgentManagePermission: () => true,
    }));
    mock.module("@/lib/db/schema", () => schema);
    mock.module("@/lib/db", () => ({
      db: createDbMock({ selectResults: [], insertCalls: [] }),
    }));
    mock.module("@/lib/skills/filesystem", () => ({
      createSkillDirectory: async () => undefined,
      writeSkillMd: async () => undefined,
      writeSkillMdRaw: async () => undefined,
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

    const { POST } = await import("@/app/api/skills/route");

    const response = await POST(
      new Request("http://localhost/api/skills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Agent", systemPrompt: "system prompt" }),
      })
    );

    expect(response.status).toBe(400);
  });

  it("rejects skill creation for org members without agent management permission", async () => {
    mock.module("@/lib/auth-server", () => ({
      getUser: async () => ({ id: "user-1" }),
    }));
    mock.module("@/lib/org-member", () => ({
      requireOrgMember: async () => ({ orgId: "org-1", role: "member" }),
      hasAgentManagePermission: () => false,
    }));
    mock.module("@/lib/db/schema", () => schema);
    mock.module("@/lib/db", () => ({
      db: createDbMock({ selectResults: [], insertCalls: [] }),
    }));
    mock.module("@/lib/skills/filesystem", () => ({
      createSkillDirectory: async () => undefined,
      writeSkillMd: async () => undefined,
      writeSkillMdRaw: async () => undefined,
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

    const { POST } = await import("@/app/api/skills/route");

    const response = await POST(
      new Request("http://localhost/api/skills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orgId: "org-1",
          name: "Agent",
          systemPrompt: "system prompt",
        }),
      })
    );

    expect(response.status).toBe(403);
  });

  it("creates an org-owned agent for users with agent management permission", async () => {
    const insertCalls: InsertCall[] = [];
    mock.module("@/lib/auth-server", () => ({
      getUser: async () => ({ id: "user-1" }),
    }));
    mock.module("@/lib/org-member", () => ({
      requireOrgMember: async () => ({ orgId: "org-1", role: "agent_admin" }),
      hasAgentManagePermission: () => true,
    }));
    mock.module("@/lib/db/schema", () => schema);
    mock.module("@/lib/db", () => ({
      db: createDbMock({
        selectResults: [[{ id: "skill-1", orgId: "org-1", userId: "user-1", name: "Agent" }]],
        insertCalls,
      }),
    }));
    mock.module("@/lib/skills/filesystem", () => ({
      createSkillDirectory: async () => undefined,
      writeSkillMd: async () => undefined,
      writeSkillMdRaw: async () => undefined,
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

    const { POST } = await import("@/app/api/skills/route");

    const response = await POST(
      new Request("http://localhost/api/skills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orgId: "org-1",
          name: "Agent",
          systemPrompt: "system prompt",
        }),
      })
    );

    expect(response.status).toBe(200);
    expect(insertCalls[0]?.table).toBe(schema.skills);
    expect(insertCalls[0]?.value).toEqual(
      expect.objectContaining({
        userId: "user-1",
        orgId: "org-1",
        name: "Agent",
      })
    );
  });
});
