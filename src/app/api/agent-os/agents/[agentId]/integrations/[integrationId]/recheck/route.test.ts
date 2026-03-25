import { beforeEach, describe, expect, it, mock } from "bun:test";

let currentUser: { id: string } | null = { id: "user_1" };
const canManageAgent = mock(async () => true);
const listAgentIntegrations = mock(async () => ({ integrations: [] }));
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

describe("agent os integration recheck route", () => {
  beforeEach(() => {
    currentUser = { id: "user_1" };
    canManageAgent.mockReset();
    canManageAgent.mockResolvedValue(true);
    recheckAgentIntegration.mockReset();
    recheckAgentIntegration.mockResolvedValue({
      integrationId: "integration_1",
      installationState: "ready",
      healthState: "ok",
    });
  });

  it("rechecks one integration for authorized agent admins", async () => {
    const { POST } = await routeModulePromise;
    const response = await POST(new Request("http://localhost", { method: "POST" }), {
      params: Promise.resolve({
        agentId: "agent_1",
        integrationId: "integration_1",
      }),
    } as never);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      ok: true,
      item: {
        integrationId: "integration_1",
        installationState: "ready",
        healthState: "ok",
      },
    });
  });
});
