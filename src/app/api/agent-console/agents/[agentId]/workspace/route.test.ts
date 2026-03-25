import { beforeEach, describe, expect, it, mock } from "bun:test";

let currentUser: { id: string } | null = { id: "user_1" };
const listManageableAgents = mock(async () => []);
const getAgentWorkspaceShell = mock(async () => ({
  agent: {
    id: "agent_1",
    name: "Operations Assistant",
    summary: "Handles daily summaries",
    status: "active",
  },
  navigation: {
    contacts: true,
    tasks: true,
    runs: true,
    integrations: true,
    apiKeys: true,
    settings: true,
  },
  capabilities: {
    canEdit: true,
    canManageApiKeys: true,
  },
}));

mock.module("@/lib/auth-server", () => ({
  getUser: mock(async () => currentUser),
}));

mock.module("@/lib/agent-os-management-application", () => ({
  listManageableAgents,
  getAgentWorkspaceShell,
}));

mock.module("@/lib/agent-os-adapters/persistence/drizzle", () => ({
  createDrizzleAgentOsManagementQueryAdapter: mock(() => ({
    listManageableAgents: mock(async () => []),
    getAgentWorkspaceShell: mock(async () => null),
  })),
  createDrizzleAgentApiKeyAdapter: mock(() => ({
    canManageAgent: mock(async () => true),
  })),
}));

const routeModulePromise = import("./route");

describe("agent console workspace route", () => {
  beforeEach(() => {
    currentUser = { id: "user_1" };
    getAgentWorkspaceShell.mockReset();
    getAgentWorkspaceShell.mockResolvedValue({
      agent: {
        id: "agent_1",
        name: "Operations Assistant",
        summary: "Handles daily summaries",
        status: "active",
      },
      navigation: {
        contacts: true,
        tasks: true,
        runs: true,
        integrations: true,
        apiKeys: true,
        settings: true,
      },
      capabilities: {
        canEdit: true,
        canManageApiKeys: true,
      },
    });
  });

  it("returns the workspace shell for authorized users", async () => {
    const { GET } = await routeModulePromise;
    const response = await GET(new Request("http://localhost"), {
      params: Promise.resolve({ agentId: "agent_1" }),
    } as never);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      ok: true,
      item: expect.objectContaining({
        agent: expect.objectContaining({
          id: "agent_1",
        }),
      }),
    });
  });

  it("rejects forbidden access", async () => {
    getAgentWorkspaceShell.mockRejectedValueOnce(new Error("forbidden"));
    const { GET } = await routeModulePromise;
    const response = await GET(new Request("http://localhost"), {
      params: Promise.resolve({ agentId: "agent_1" }),
    } as never);

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "Forbidden",
    });
  });

  it("rejects unauthenticated requests", async () => {
    currentUser = null;
    const { GET } = await routeModulePromise;
    const response = await GET(new Request("http://localhost"), {
      params: Promise.resolve({ agentId: "agent_1" }),
    } as never);

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      error: "Unauthorized",
    });
  });
});
