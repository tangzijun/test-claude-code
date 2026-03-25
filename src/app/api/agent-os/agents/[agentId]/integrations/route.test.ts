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

describe("agent os integrations collection route", () => {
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
    installAgentIntegration.mockReset();
    installAgentIntegration.mockResolvedValue({
      integrationId: "integration_1",
    });
  });

  it("lists integrations for authorized agent admins", async () => {
    const { GET } = await routeModulePromise;
    const response = await GET(new Request("http://localhost"), {
      params: Promise.resolve({ agentId: "agent_1" }),
    } as never);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      ok: true,
      list: expect.any(Array),
    });
  });

  it("installs an integration for authorized agent admins", async () => {
    const { POST } = await routeModulePromise;
    const response = await POST(
      new Request("http://localhost", {
        method: "POST",
        body: JSON.stringify({
          integrationKey: "slack",
          config: { workspace: "acme" },
        }),
      }),
      {
        params: Promise.resolve({ agentId: "agent_1" }),
      } as never
    );

    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toEqual({
      ok: true,
      item: {
        integrationId: "integration_1",
      },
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

  it("rejects non-admin users", async () => {
    canManageAgent.mockResolvedValueOnce(false);
    const { GET } = await routeModulePromise;
    const response = await GET(new Request("http://localhost"), {
      params: Promise.resolve({ agentId: "agent_1" }),
    } as never);

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "Forbidden",
    });
  });

  it("rejects missing integration keys", async () => {
    const { POST } = await routeModulePromise;
    const response = await POST(
      new Request("http://localhost", {
        method: "POST",
        body: JSON.stringify({ integrationKey: "  " }),
      }),
      {
        params: Promise.resolve({ agentId: "agent_1" }),
      } as never
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      ok: false,
      error: "invalid_request",
      message: "integrationKey is required",
    });
  });
});
