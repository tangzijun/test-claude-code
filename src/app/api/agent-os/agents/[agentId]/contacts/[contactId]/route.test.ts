import { beforeEach, describe, expect, it, mock } from "bun:test";

let currentUser: { id: string } | null = { id: "user_1" };
const canManageAgent = mock(async () => true);
const getContact = mock(async () => ({
  id: "contact_1",
  agentId: "agent_1",
  name: "Boss",
  status: "active",
  notes: null,
  permissions: ["chat_use_self"],
  metadata: { email: "boss@example.com" },
  createdAt: new Date("2026-03-25T00:00:00.000Z"),
  updatedAt: new Date("2026-03-25T00:00:00.000Z"),
}));
const updateContact = mock(async () => ({
  id: "contact_1",
  agentId: "agent_1",
  name: "Boss Renamed",
  status: "active",
  notes: "owner",
  permissions: ["chat_use_self"],
  metadata: { email: "boss@example.com" },
  createdAt: new Date("2026-03-25T00:00:00.000Z"),
  updatedAt: new Date("2026-03-25T00:00:01.000Z"),
}));
const createDrizzleAgentApiKeyAdapter = mock(() => ({
  canManageAgent: mock(async () => true),
  listAgentApiKeys: mock(async () => []),
  createAgentApiKey: mock(async () => ({
    id: "key_1",
    plainTextKey: "aok_live_secret",
    keyPrefix: "aok_live_secret",
    expiresAt: null,
  })),
  revokeAgentApiKey: mock(async () => undefined),
}));

mock.module("@/lib/auth-server", () => ({
  getUser: mock(async () => currentUser),
}));

mock.module("@/lib/agent-os-adapters/persistence/drizzle", () => ({
  createDrizzleContactManagementAdapter: mock(() => ({
    canManageAgent,
    getContact,
    updateContact,
  })),
  createDrizzleAgentApiKeyAdapter,
}));

const routeModulePromise = import("./route");

describe("agent os contact item route", () => {
  beforeEach(() => {
    currentUser = { id: "user_1" };
    canManageAgent.mockReset();
    canManageAgent.mockResolvedValue(true);
    getContact.mockReset();
    getContact.mockResolvedValue({
      id: "contact_1",
      agentId: "agent_1",
      name: "Boss",
      status: "active",
      notes: null,
      permissions: ["chat_use_self"],
      metadata: { email: "boss@example.com" },
      createdAt: new Date("2026-03-25T00:00:00.000Z"),
      updatedAt: new Date("2026-03-25T00:00:00.000Z"),
    });
    updateContact.mockReset();
    updateContact.mockResolvedValue({
      id: "contact_1",
      agentId: "agent_1",
      name: "Boss Renamed",
      status: "active",
      notes: "owner",
      permissions: ["chat_use_self"],
      metadata: { email: "boss@example.com" },
      createdAt: new Date("2026-03-25T00:00:00.000Z"),
      updatedAt: new Date("2026-03-25T00:00:01.000Z"),
    });
  });

  it("gets a contact for authorized agent admins", async () => {
    const { GET } = await routeModulePromise;
    const response = await GET(new Request("http://localhost"), {
      params: Promise.resolve({ agentId: "agent_1", contactId: "contact_1" }),
    } as never);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      ok: true,
      item: expect.objectContaining({
        id: "contact_1",
        agentId: "agent_1",
      }),
    });
  });

  it("updates a contact for authorized agent admins", async () => {
    const { PATCH } = await routeModulePromise;
    const response = await PATCH(
      new Request("http://localhost", {
        method: "PATCH",
        body: JSON.stringify({
          name: "Boss Renamed",
          notes: "owner",
        }),
      }),
      {
        params: Promise.resolve({ agentId: "agent_1", contactId: "contact_1" }),
      } as never
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      ok: true,
      item: expect.objectContaining({
        agentId: "agent_1",
        name: "Boss Renamed",
      }),
    });
  });

  it("returns not found when the contact does not exist", async () => {
    getContact.mockResolvedValueOnce(null);
    const { GET } = await routeModulePromise;
    const response = await GET(new Request("http://localhost"), {
      params: Promise.resolve({ agentId: "agent_1", contactId: "missing" }),
    } as never);

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      error: "Not Found",
    });
  });

  it("rejects unauthenticated requests", async () => {
    currentUser = null;
    const { GET } = await routeModulePromise;
    const response = await GET(new Request("http://localhost"), {
      params: Promise.resolve({ agentId: "agent_1", contactId: "contact_1" }),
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
      params: Promise.resolve({ agentId: "agent_1", contactId: "contact_1" }),
    } as never);

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "Forbidden",
    });
  });

  it("rejects blank names in patch", async () => {
    const { PATCH } = await routeModulePromise;
    const response = await PATCH(
      new Request("http://localhost", {
        method: "PATCH",
        body: JSON.stringify({
          name: "   ",
        }),
      }),
      {
        params: Promise.resolve({ agentId: "agent_1", contactId: "contact_1" }),
      } as never
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      ok: false,
      error: "invalid_request",
      message: "name must not be empty",
    });
  });
});
