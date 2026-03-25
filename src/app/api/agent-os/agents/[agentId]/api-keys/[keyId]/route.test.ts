import { beforeEach, describe, expect, it, mock } from "bun:test";

let currentUser: { id: string } | null = { id: "user_1" };
const canManageAgent = mock(async () => true);
const revokeAgentApiKey = mock(async () => undefined);
const createDrizzleContactManagementAdapter = mock(() => ({
  canManageAgent: mock(async () => true),
  listContacts: mock(async () => []),
  getContact: mock(async () => null),
  createContact: mock(async () => null),
  updateContact: mock(async () => null),
}));

mock.module("@/lib/auth-server", () => ({
  getUser: mock(async () => currentUser),
}));

mock.module("@/lib/agent-os-adapters/persistence/drizzle", () => ({
  createDrizzleContactManagementAdapter,
  createDrizzleAgentApiKeyAdapter: mock(() => ({
    canManageAgent,
    revokeAgentApiKey,
  })),
}));

const routeModulePromise = import("./route");

describe("agent os api key item route", () => {
  beforeEach(() => {
    currentUser = { id: "user_1" };
    canManageAgent.mockReset();
    canManageAgent.mockResolvedValue(true);
    revokeAgentApiKey.mockReset();
    revokeAgentApiKey.mockResolvedValue(undefined);
  });

  it("revokes a key for an authorized agent admin", async () => {
    const { DELETE } = await routeModulePromise;
    const response = await DELETE(new Request("http://localhost"), {
      params: Promise.resolve({
        agentId: "agent_1",
        keyId: "key_1",
      }),
    } as never);

    expect(revokeAgentApiKey).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      ok: true,
    });
  });

  it("rejects unauthenticated deletes", async () => {
    currentUser = null;
    const { DELETE } = await routeModulePromise;
    const response = await DELETE(new Request("http://localhost"), {
      params: Promise.resolve({
        agentId: "agent_1",
        keyId: "key_1",
      }),
    } as never);

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      error: "Unauthorized",
    });
  });

  it("rejects non-admin deletes", async () => {
    canManageAgent.mockResolvedValueOnce(false);
    const { DELETE } = await routeModulePromise;
    const response = await DELETE(new Request("http://localhost"), {
      params: Promise.resolve({
        agentId: "agent_1",
        keyId: "key_1",
      }),
    } as never);

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "Forbidden",
    });
  });
});
