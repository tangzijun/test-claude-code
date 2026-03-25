import { beforeEach, describe, expect, it, mock } from "bun:test";

let currentUser: { id: string } | null = { id: "user_1" };
const canManageAgent = mock(async () => true);
const listContacts = mock(async () => [
  {
    id: "contact_1",
    agentId: "agent_1",
    name: "Boss",
    status: "active",
    notes: null,
    permissions: ["chat_use_self"],
    metadata: { email: "boss@example.com" },
    createdAt: new Date("2026-03-25T00:00:00.000Z"),
    updatedAt: new Date("2026-03-25T00:00:00.000Z"),
  },
]);
const createContact = mock(async () => ({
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
    listContacts,
    createContact,
  })),
  createDrizzleAgentApiKeyAdapter,
}));

const routeModulePromise = import("./route");

describe("agent os contacts collection route", () => {
  beforeEach(() => {
    currentUser = { id: "user_1" };
    canManageAgent.mockReset();
    canManageAgent.mockResolvedValue(true);
    listContacts.mockReset();
    listContacts.mockResolvedValue([
      {
        id: "contact_1",
        agentId: "agent_1",
        name: "Boss",
        status: "active",
        notes: null,
        permissions: ["chat_use_self"],
        metadata: { email: "boss@example.com" },
        createdAt: new Date("2026-03-25T00:00:00.000Z"),
        updatedAt: new Date("2026-03-25T00:00:00.000Z"),
      },
    ]);
    createContact.mockReset();
    createContact.mockResolvedValue({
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
  });

  it("lists contacts for authorized agent admins", async () => {
    const { GET } = await routeModulePromise;
    const response = await GET(new Request("http://localhost"), {
      params: Promise.resolve({ agentId: "agent_1" }),
    } as never);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      ok: true,
      list: [
        expect.objectContaining({
          id: "contact_1",
          agentId: "agent_1",
        }),
      ],
    });
  });

  it("creates a contact for authorized agent admins", async () => {
    const { POST } = await routeModulePromise;
    const response = await POST(
      new Request("http://localhost", {
        method: "POST",
        body: JSON.stringify({
          name: "Boss",
          metadata: { email: "boss@example.com" },
          permissions: ["chat_use_self"],
        }),
      }),
      {
        params: Promise.resolve({ agentId: "agent_1" }),
      } as never
    );

    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toEqual({
      ok: true,
      item: expect.objectContaining({
        id: "contact_1",
        agentId: "agent_1",
      }),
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
});
