import { describe, expect, it, mock } from "bun:test";
import {
  createDrizzleAgentApiKeyAdapter,
  getAgentApiKeyPrefix,
  hashAgentApiKey,
} from "./agent-api-key-drizzle-adapter";

describe("drizzle agent api key adapter", () => {
  it("checks whether a user can manage an agent", async () => {
    const select = mock(() => {
      const chain = {
        from: mock(() => chain),
        where: mock(() => chain),
        limit: mock(async () => [{ id: "admin_1" }]),
      };
      return chain;
    });

    const adapter = createDrizzleAgentApiKeyAdapter({
      select,
      insert: (() => {
        throw new Error("not used");
      }) as never,
      update: (() => {
        throw new Error("not used");
      }) as never,
    });

    await expect(
      adapter.canManageAgent({ agentId: "agent_1", userId: "user_1" })
    ).resolves.toBe(true);
  });

  it("creates and hashes a new api key", async () => {
    const values = mock(() => ({
      $returningId: async () => [{ id: "key_1" }],
    }));
    const insert = mock(() => ({
      values,
    }));

    const adapter = createDrizzleAgentApiKeyAdapter({
      select: (() => {
        throw new Error("not used");
      }) as never,
      insert,
      update: (() => {
        throw new Error("not used");
      }) as never,
    });

    const created = await adapter.createAgentApiKey({
      agentId: "agent_1",
      name: "Primary key",
      createdBy: "user_1",
    });

    expect(created.id).toBe("key_1");
    expect(created.plainTextKey.startsWith("aok_live_")).toBe(true);
    expect(created.keyPrefix).toBe(getAgentApiKeyPrefix(created.plainTextKey));
    const inserted = values.mock.calls[0]?.[0];
    expect(inserted.keyHash).toBe(hashAgentApiKey(created.plainTextKey));
  });

  it("lists existing keys for an agent", async () => {
    const select = mock(() => {
      const chain = {
        from: mock(() => chain),
        where: mock(async () => [
          {
            id: "key_1",
            name: "Primary",
            keyPrefix: "aok_live_123",
            status: "active",
            lastUsedAt: null,
            expiresAt: null,
            revokedAt: null,
            createdAt: new Date("2026-03-25T00:00:00.000Z"),
            updatedAt: new Date("2026-03-25T00:00:00.000Z"),
          },
        ]),
      };
      return chain;
    });

    const adapter = createDrizzleAgentApiKeyAdapter({
      select,
      insert: (() => {
        throw new Error("not used");
      }) as never,
      update: (() => {
        throw new Error("not used");
      }) as never,
    });

    const rows = await adapter.listAgentApiKeys({ agentId: "agent_1" });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.name).toBe("Primary");
  });

  it("revokes an api key for an agent", async () => {
    const where = mock(async () => []);
    const set = mock(() => ({ where }));
    const update = mock(() => ({ set }));

    const adapter = createDrizzleAgentApiKeyAdapter({
      select: (() => {
        throw new Error("not used");
      }) as never,
      insert: (() => {
        throw new Error("not used");
      }) as never,
      update,
    });

    await adapter.revokeAgentApiKey({
      agentId: "agent_1",
      keyId: "key_1",
    });

    expect(update).toHaveBeenCalledTimes(1);
    expect(set).toHaveBeenCalledTimes(1);
    expect(where).toHaveBeenCalledTimes(1);
  });
});
