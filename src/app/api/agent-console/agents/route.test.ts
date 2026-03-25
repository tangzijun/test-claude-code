import { beforeEach, describe, expect, it, mock } from "bun:test";

let currentUser: { id: string } | null = { id: "user_1" };
const listManageableAgents = mock(async () => [
  {
    id: "agent_1",
    name: "Operations Assistant",
    summary: "Handles daily summaries",
    status: "active",
    contactCount: 24,
    taskCount: 3,
    lastActivityAt: new Date("2026-03-26T00:00:00.000Z"),
  },
]);
const getAgentWorkspaceShell = mock(async () => null);
const createDrizzleAgentOsManagementQueryAdapter = mock(() => ({
  listManageableAgents: mock(async () => []),
  getAgentWorkspaceShell: mock(async () => null),
}));

mock.module("@/lib/auth-server", () => ({
  getUser: mock(async () => currentUser),
}));

mock.module("@/lib/agent-os-management-application", () => ({
  listManageableAgents,
  getAgentWorkspaceShell,
}));

mock.module("@/lib/agent-os-adapters/persistence/drizzle", () => ({
  createDrizzleAgentOsManagementQueryAdapter,
  createDrizzleAgentApiKeyAdapter: mock(() => ({
    canManageAgent: mock(async () => true),
  })),
}));

const routeModulePromise = import("./route");

describe("agent console agents route", () => {
  beforeEach(() => {
    currentUser = { id: "user_1" };
    listManageableAgents.mockReset();
    listManageableAgents.mockResolvedValue([
      {
        id: "agent_1",
        name: "Operations Assistant",
        summary: "Handles daily summaries",
        status: "active",
        contactCount: 24,
        taskCount: 3,
        lastActivityAt: new Date("2026-03-26T00:00:00.000Z"),
      },
    ]);
  });

  it("lists manageable agents for authenticated users", async () => {
    const { GET } = await routeModulePromise;
    const response = await GET(new Request("http://localhost"));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      ok: true,
      list: [
        expect.objectContaining({
          id: "agent_1",
          contactCount: 24,
        }),
      ],
    });
  });

  it("rejects unauthenticated requests", async () => {
    currentUser = null;
    const { GET } = await routeModulePromise;
    const response = await GET(new Request("http://localhost"));

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      error: "Unauthorized",
    });
  });
});
