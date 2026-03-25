import { afterEach, beforeEach, describe, expect, it, mock } from "bun:test";

let currentUser: { id: string } | null = { id: "user_1" };
const canManageAgent = mock(async () => true);
const listAgentApiKeys = mock(async () => [
  {
    id: "key_1",
    name: "Primary",
    keyPrefix: "aok_live_1234",
    status: "active",
    lastUsedAt: null,
    expiresAt: null,
    revokedAt: null,
    createdAt: new Date("2026-03-25T00:00:00.000Z"),
    updatedAt: new Date("2026-03-25T00:00:00.000Z"),
  },
]);
const createAgentApiKey = mock(async () => ({
  id: "key_1",
  plainTextKey: "aok_live_secret",
  keyPrefix: "aok_live_secret",
  expiresAt: null,
}));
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
    listAgentApiKeys,
    createAgentApiKey,
  })),
}));

const routeModulePromise = import("./route");

describe("agent os api key collection route", () => {
  beforeEach(() => {
    currentUser = { id: "user_1" };
    canManageAgent.mockReset();
    canManageAgent.mockResolvedValue(true);
    listAgentApiKeys.mockReset();
    listAgentApiKeys.mockResolvedValue([
      {
        id: "key_1",
        name: "Primary",
        keyPrefix: "aok_live_1234",
        status: "active",
        lastUsedAt: null,
        expiresAt: null,
        revokedAt: null,
        createdAt: new Date("2026-03-25T00:00:00.000Z"),
        updatedAt: new Date("2026-03-25T00:00:00.000Z"),
      },
    ]);
    createAgentApiKey.mockReset();
    createAgentApiKey.mockResolvedValue({
      id: "key_1",
      plainTextKey: "aok_live_secret",
      keyPrefix: "aok_live_secret",
      expiresAt: null,
    });
  });

  afterEach(() => {
    currentUser = { id: "user_1" };
  });

  it("lists keys for authorized agent admins", async () => {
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

  it("creates a new key for authorized agent admins", async () => {
    const { POST } = await routeModulePromise;
    const response = await POST(
      new Request("http://localhost", {
        method: "POST",
        body: JSON.stringify({ name: "Primary key" }),
      }),
      {
        params: Promise.resolve({ agentId: "agent_1" }),
      } as never
    );

    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toEqual({
      ok: true,
      item: expect.objectContaining({
        id: "key_1",
        plainTextKey: "aok_live_secret",
      }),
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

  it("rejects missing names", async () => {
    const { POST } = await routeModulePromise;
    const response = await POST(
      new Request("http://localhost", {
        method: "POST",
        body: JSON.stringify({ name: "   " }),
      }),
      {
        params: Promise.resolve({ agentId: "agent_1" }),
      } as never
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      ok: false,
      error: "invalid_request",
      message: "name is required",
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
});
