import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { agentOsApiKeys } from "@/lib/agent-os-adapters/persistence/drizzle/agent-os-schema";

type UnauthorizedResult = {
  ok: false;
  status: 401;
  body: {
    ok: false;
    error: "unauthorized";
  };
};

type AuthorizedResult = {
  ok: true;
};

type Database = Pick<typeof db, "select" | "update">;

function unauthorized(): UnauthorizedResult {
  return {
    ok: false,
    status: 401,
    body: {
      ok: false,
      error: "unauthorized",
    },
  };
}

function hashAgentApiKey(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function getAgentApiKeyPrefix(token: string): string {
  return token.slice(0, 16);
}

function readConfiguredApiKeys(): Record<string, string> {
  if (!process.env.AGENT_OS_API_KEYS) {
    return {};
  }

  try {
    const parsed = JSON.parse(process.env.AGENT_OS_API_KEYS);
    if (typeof parsed !== "object" || parsed === null) {
      return {};
    }

    return Object.fromEntries(
      Object.entries(parsed).filter(
        (entry): entry is [string, string] => typeof entry[1] === "string"
      )
    );
  } catch {
    return {};
  }
}

function extractBearerToken(request: Request): string | null {
  const authorization = request.headers.get("authorization");
  if (!authorization) {
    return null;
  }

  const [scheme, token] = authorization.split(/\s+/, 2);
  if (scheme !== "Bearer" || !token) {
    return null;
  }

  return token;
}

async function authorizeAgainstDatabase(
  database: Database,
  input: {
    agentId: string;
    token: string;
  }
): Promise<AuthorizedResult | UnauthorizedResult> {
  const keyPrefix = getAgentApiKeyPrefix(input.token);
  const keyHash = hashAgentApiKey(input.token);

  const rows = await database
    .select({
      id: agentOsApiKeys.id,
      status: agentOsApiKeys.status,
      expiresAt: agentOsApiKeys.expiresAt,
      revokedAt: agentOsApiKeys.revokedAt,
    })
    .from(agentOsApiKeys)
    .where(
      and(
        eq(agentOsApiKeys.agentId, input.agentId),
        eq(agentOsApiKeys.keyPrefix, keyPrefix),
        eq(agentOsApiKeys.keyHash, keyHash),
        eq(agentOsApiKeys.status, "active")
      )
    )
    .limit(1);

  const key = rows[0];
  if (!key) {
    return unauthorized();
  }

  const now = new Date();
  if (key.revokedAt || (key.expiresAt && key.expiresAt <= now)) {
    return unauthorized();
  }

  await database
    .update(agentOsApiKeys)
    .set({
      lastUsedAt: now,
      updatedAt: now,
    })
    .where(eq(agentOsApiKeys.id, key.id));

  return {
    ok: true,
  };
}

export async function authorizeAgentApiKeyRequest(
  request: Request,
  input: {
    agentId: string;
    database?: Database;
  }
): Promise<AuthorizedResult | UnauthorizedResult> {
  const token = extractBearerToken(request);
  if (!token) {
    return unauthorized();
  }

  const configuredKeys = readConfiguredApiKeys();
  const expectedToken = configuredKeys[input.agentId];
  if (expectedToken) {
    return expectedToken === token ? { ok: true } : unauthorized();
  }

  return authorizeAgainstDatabase(input.database ?? db, {
    agentId: input.agentId,
    token,
  });
}
