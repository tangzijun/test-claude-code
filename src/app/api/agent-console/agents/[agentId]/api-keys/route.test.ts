import { beforeEach, describe, expect, it, mock } from "bun:test";

let currentUser: { id: string } | null = { id: "user_1" };
const listManageableAgents = mock(async () => []);
const getAgentWorkspaceShell = mock(async () => null);
const listAgentContacts = mock(async () => ({ items: [], selected: null, pageInfo: { total: 0, limit: 20, offset: 0 } }));
const listAgentTasks = mock(async () => ({ items: [], selected: null, pageInfo: { total: 0, limit: 20, offset: 0 } }));
const listAgentRuns = mock(async () => ({ items: [], selected: null, pageInfo: { total: 0, limit: 20, offset: 0 } }));
const getAgentRunDetails = mock(async () => null);
const listAgentIntegrations = mock(async () => ({ items: [], selected: null, pageInfo: { total: 0, limit: 20, offset: 0 } }));
const listAgentApiKeys = mock(async () => ({
  items: [
    {
      id: "key_1",
      name: "Default Key",
      status: "active",
      keyPrefix: "aok_live_1234",
      lastUsedAt: null,
      createdAt: new Date("2026-03-26T00:00:00.000Z"),
    },
  ],
  pageInfo: { total: 1, limit: 20, offset: 0 },
}));
const getAgentSettings = mock(async () => null);

mock.module("@/lib/auth-server", () => ({
  getUser: mock(async () => currentUser),
}));

mock.module("@/lib/agent-os-management-application", () => ({
  listManageableAgents,
  getAgentWorkspaceShell,
  listAgentContacts,
  listAgentTasks,
  listAgentRuns,
  getAgentRunDetails,
  listAgentIntegrations,
  listAgentApiKeys,
  getAgentSettings,
}));

mock.module("@/lib/agent-os-adapters/persistence/drizzle", () => ({
  createDrizzleAgentOsManagementQueryAdapter: mock(() => ({})),
  createDrizzleAgentApiKeyAdapter: mock(() => ({
    canManageAgent: mock(async () => true),
  })),
}));

const routeModulePromise = import("./route");

describe("agent console api keys route", () => {
  beforeEach(() => {
    currentUser = { id: "user_1" };
  });

  it("returns api keys page data", async () => {
    const { GET } = await routeModulePromise;
    const response = await GET(new Request("http://localhost"), {
      params: Promise.resolve({ agentId: "agent_1" }),
    } as never);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      ok: true,
      item: expect.objectContaining({
        items: [expect.objectContaining({ id: "key_1" })],
      }),
    });
  });
});
