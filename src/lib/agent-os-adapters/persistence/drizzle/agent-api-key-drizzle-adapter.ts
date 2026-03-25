import { createHash, randomBytes } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { agentOsDb } from "./agent-os-db";
import { agentOsApiKeys, agentOsAdmins } from "./agent-os-schema";

type DrizzleDatabase = Pick<typeof agentOsDb, "select" | "insert" | "update">;

export type AgentApiKeyRecord = {
  id: string;
  name: string;
  keyPrefix: string;
  status: string;
  lastUsedAt: Date | null;
  expiresAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export function hashAgentApiKey(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function getAgentApiKeyPrefix(token: string): string {
  return token.slice(0, 16);
}

export function generateAgentApiKeyValue(): string {
  return `aok_live_${randomBytes(24).toString("hex")}`;
}

export function createDrizzleAgentApiKeyAdapter(
  database: DrizzleDatabase = agentOsDb
) {
  return {
    async canManageAgent({ agentId, userId }: { agentId: string; userId: string }) {
      const rows = await database
        .select({
          id: agentOsAdmins.id,
        })
        .from(agentOsAdmins)
        .where(
          and(
            eq(agentOsAdmins.agentId, agentId),
            eq(agentOsAdmins.userId, userId)
          )
        )
        .limit(1);

      return Boolean(rows[0]?.id);
    },

    async listAgentApiKeys({ agentId }: { agentId: string }): Promise<AgentApiKeyRecord[]> {
      return database
        .select({
          id: agentOsApiKeys.id,
          name: agentOsApiKeys.name,
          keyPrefix: agentOsApiKeys.keyPrefix,
          status: agentOsApiKeys.status,
          lastUsedAt: agentOsApiKeys.lastUsedAt,
          expiresAt: agentOsApiKeys.expiresAt,
          revokedAt: agentOsApiKeys.revokedAt,
          createdAt: agentOsApiKeys.createdAt,
          updatedAt: agentOsApiKeys.updatedAt,
        })
        .from(agentOsApiKeys)
        .where(eq(agentOsApiKeys.agentId, agentId));
    },

    async createAgentApiKey(input: {
      agentId: string;
      name: string;
      createdBy: string;
      expiresAt?: Date | null;
    }) {
      const plainTextKey = generateAgentApiKeyValue();
      const keyPrefix = getAgentApiKeyPrefix(plainTextKey);
      const keyHash = hashAgentApiKey(plainTextKey);
      const insertQuery = database
        .insert(agentOsApiKeys)
        .values({
          agentId: input.agentId,
          name: input.name,
          keyPrefix,
          keyHash,
          status: "active",
          expiresAt: input.expiresAt ?? null,
          createdBy: input.createdBy,
        }) as
        | Promise<Array<{ id?: string }>>
        | { $returningId: () => Promise<Array<{ id?: string }>> };

      const insertedRows =
        "$returningId" in insertQuery
          ? await insertQuery.$returningId()
          : await insertQuery;

      const id = insertedRows[0]?.id;
      if (!id) {
        throw new Error("Failed to create agent api key");
      }

      return {
        id,
        plainTextKey,
        keyPrefix,
        expiresAt: input.expiresAt ?? null,
      };
    },

    async revokeAgentApiKey(input: { agentId: string; keyId: string }) {
      const now = new Date();
      await database
        .update(agentOsApiKeys)
        .set({
          status: "revoked",
          revokedAt: now,
          updatedAt: now,
        })
        .where(
          and(eq(agentOsApiKeys.agentId, input.agentId), eq(agentOsApiKeys.id, input.keyId))
        );
    },
  };
}
