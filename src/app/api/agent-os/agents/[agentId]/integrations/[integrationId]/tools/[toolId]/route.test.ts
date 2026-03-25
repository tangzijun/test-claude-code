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

describe("agent os integration tool binding route", () => {
  beforeEach(() => {
    currentUser = { id: "user_1" };
    canManageAgent.mockReset();
    canManageAgent.mockResolvedValue(true);
    updateAgentToolBinding.mockReset();
    updateAgentToolBinding.mockResolvedValue({
      bindingId: "binding_1",
    });
  });

  it("updates one integration tool binding for authorized agent admins", async () => {
    const { PATCH } = await routeModulePromise;
    const response = await PATCH(
      new Request("http://localhost", {
        method: "PATCH",
        body: JSON.stringify({
          status: "enabled",
          executionPolicy: "allow",
          triggerPolicy: "agent_may_execute",
        }),
      }),
      {
        params: Promise.resolve({
          agentId: "agent_1",
          integrationId: "integration_1",
          toolId: "tool_1",
        }),
      } as never
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      ok: true,
      item: {
        bindingId: "binding_1",
      },
    });
  });

  it("rejects missing execution policy payload", async () => {
    const { PATCH } = await routeModulePromise;
    const response = await PATCH(
      new Request("http://localhost", {
        method: "PATCH",
        body: JSON.stringify({
          status: "enabled",
          executionPolicy: " ",
          triggerPolicy: "agent_may_execute",
        }),
      }),
      {
        params: Promise.resolve({
          agentId: "agent_1",
          integrationId: "integration_1",
          toolId: "tool_1",
        }),
      } as never
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      ok: false,
      error: "invalid_request",
      message: "executionPolicy is required",
    });
  });
});
