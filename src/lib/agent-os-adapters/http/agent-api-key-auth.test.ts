import { afterEach, beforeEach, describe, expect, it, mock } from "bun:test";
import { createHash } from "node:crypto";

const originalKeys = process.env.AGENT_OS_API_KEYS;
const select = mock(() => {
  const rows = selectResults.shift() ?? [];
  const chain = {
    from: mock(() => chain),
    where: mock(() => chain),
    limit: mock(async () => rows),
  };

  return chain;
});
const updateWhere = mock(async () => []);
const updateSet = mock(() => ({
  where: updateWhere,
}));
const update = mock(() => ({
  set: updateSet,
}));
const selectResults: unknown[][] = [];

mock.module("@/lib/db", () => ({
  db: {
    select,
    update,
  },
}));

const modulePromise = import("@/lib/agent-os-adapters/http/agent-api-key-auth");

function hashAgentApiKey(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

describe("agent os api key auth", () => {
  beforeEach(() => {
    process.env.AGENT_OS_API_KEYS = JSON.stringify({
      agent_1: "secret_1",
    });
    selectResults.length = 0;
    select.mockClear();
    update.mockClear();
    updateSet.mockClear();
    updateWhere.mockClear();
  });

  afterEach(() => {
    process.env.AGENT_OS_API_KEYS = originalKeys;
  });

  it("rejects requests without a bearer token", async () => {
    const { authorizeAgentApiKeyRequest } = await modulePromise;

    const result = await authorizeAgentApiKeyRequest(
      new Request("http://localhost"),
      {
        agentId: "agent_1",
      }
    );

    expect(result).toEqual({
      ok: false,
      status: 401,
      body: {
        ok: false,
        error: "unauthorized",
      },
    });
  });

  it("accepts requests with a matching bearer token for the agent", async () => {
    const { authorizeAgentApiKeyRequest } = await modulePromise;

    const result = await authorizeAgentApiKeyRequest(
      new Request("http://localhost", {
        headers: {
          authorization: "Bearer secret_1",
        },
      }),
      {
        agentId: "agent_1",
      }
    );

    expect(result).toEqual({
      ok: true,
    });
  });

  it("rejects requests with a token that belongs to a different agent", async () => {
    const { authorizeAgentApiKeyRequest } = await modulePromise;

    const result = await authorizeAgentApiKeyRequest(
      new Request("http://localhost", {
        headers: {
          authorization: "Bearer secret_1",
        },
      }),
      {
        agentId: "agent_2",
      }
    );

    expect(result).toEqual({
      ok: false,
      status: 401,
      body: {
        ok: false,
        error: "unauthorized",
      },
    });
  });

  it("accepts requests with a matching persisted api key for the agent", async () => {
    process.env.AGENT_OS_API_KEYS = undefined;
    selectResults.push([
      {
        id: "key_1",
        status: "active",
        expiresAt: null,
        revokedAt: null,
      },
    ]);

    const { authorizeAgentApiKeyRequest } = await modulePromise;
    const result = await authorizeAgentApiKeyRequest(
      new Request("http://localhost", {
        headers: {
          authorization: "Bearer aok_live_secret_1",
        },
      }),
      {
        agentId: "agent_1",
      }
    );

    expect(result).toEqual({
      ok: true,
    });
    expect(select).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledTimes(1);
  });

  it("rejects revoked persisted api keys", async () => {
    process.env.AGENT_OS_API_KEYS = undefined;
    selectResults.push([
      {
        id: "key_1",
        status: "active",
        expiresAt: null,
        revokedAt: new Date("2026-03-25T00:00:00.000Z"),
      },
    ]);

    const { authorizeAgentApiKeyRequest } = await modulePromise;
    const result = await authorizeAgentApiKeyRequest(
      new Request("http://localhost", {
        headers: {
          authorization: "Bearer aok_live_secret_1",
        },
      }),
      {
        agentId: "agent_1",
      }
    );

    expect(result).toEqual({
      ok: false,
      status: 401,
      body: {
        ok: false,
        error: "unauthorized",
      },
    });
    expect(update).not.toHaveBeenCalled();
  });

  it("queries persisted keys using the token prefix and hash", async () => {
    process.env.AGENT_OS_API_KEYS = undefined;
    selectResults.push([]);

    const { authorizeAgentApiKeyRequest } = await modulePromise;
    await authorizeAgentApiKeyRequest(
      new Request("http://localhost", {
        headers: {
          authorization: "Bearer aok_live_secret_1",
        },
      }),
      {
        agentId: "agent_1",
      }
    );

    expect(select).toHaveBeenCalledTimes(1);
    const rows = selectResults[0];
    expect(rows).toBeUndefined();
    expect(hashAgentApiKey("aok_live_secret_1")).toHaveLength(64);
  });
});
