import { beforeEach, describe, expect, it, mock } from "bun:test";

let currentUser: { id: string } | null = { id: "user_1" };
const canManageAgent = mock(async () => true);
const listAgentIntegrations = mock(async () => ({
  integrations: [
    {
      id: "integration_1",
      integrationKey: "slack",
      status: "active",
      installationState: "ready",
      healthState: "ok",
      tools: [],
    },
  ],
}));
const installAgentIntegration = mock(async () => ({
  integrationId: "integration_1",
}));
const recheckAgentIntegration = mock(async () => ({
  integrationId: "integration_1",
  installationState: "ready",
  healthState: "ok",
}));
const updateAgentToolBinding = mock(async () => ({
  bindingId: "binding_1",
}));

mock.module("@/lib/auth-server", () => ({
  getUser: mock(async () => currentUser),
}));

mock.module("@/lib/agent-os-application", () => ({
  listAgentIntegrations,
  installAgentIntegration,
  recheckAgentIntegration,
  updateAgentToolBinding,
}));

mock.module("@/lib/agent-os-adapters/persistence/drizzle", () => ({
  createDrizzleAgentOsManagedIntegrationsAdapter: mock(() => ({
    canManageAgent,
  })),
}));

const routeModulePromise = import("./route");

describe("agent os integration item route", () => {
  beforeEach(() => {
    currentUser = { id: "user_1" };
    canManageAgent.mockReset();
    canManageAgent.mockResolvedValue(true);
    listAgentIntegrations.mockReset();
    listAgentIntegrations.mockResolvedValue({
      integrations: [
        {
          id: "integration_1",
          integrationKey: "slack",
          status: "active",
          installationState: "ready",
          healthState: "ok",
          tools: [],
        },
      ],
    });
  });

  it("returns one integration for authorized agent admins", async () => {
    const { GET } = await routeModulePromise;
    const response = await GET(new Request("http://localhost"), {
      params: Promise.resolve({
        agentId: "agent_1",
        integrationId: "integration_1",
      }),
    } as never);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      ok: true,
      item: expect.objectContaining({
        id: "integration_1",
      }),
    });
  });

  it("returns not found when the integration does not exist", async () => {
    listAgentIntegrations.mockResolvedValueOnce({ integrations: [] });
    const { GET } = await routeModulePromise;
    const response = await GET(new Request("http://localhost"), {
      params: Promise.resolve({
        agentId: "agent_1",
        integrationId: "missing",
      }),
    } as never);

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      error: "Not Found",
    });
  });
});
