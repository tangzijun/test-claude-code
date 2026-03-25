import { and, eq } from "drizzle-orm";
import { agentOsDb } from "./agent-os-db";
import {
  agentOsAdmins,
  agentOsIntegrationTools,
  agentOsIntegrations,
  agentOsToolBindings,
} from "./agent-os-schema";

type DrizzleDatabase = Pick<typeof agentOsDb, "select" | "insert" | "update">;

type ListedToolRow = {
  id: string;
  toolKey: string;
  toolName: string;
  status?: string;
};

type RawListedToolRow = {
  id: string;
  toolKey: string;
  toolName: string;
  status?: string | null;
};

type ListedIntegrationRow = {
  id: string;
  agentId: string;
  integrationKey: string;
  status: string;
  installationState: string;
  healthState: string;
};

type RawListRow = {
  integration: ListedIntegrationRow;
  tool?: RawListedToolRow | null;
};

type InstallAgentIntegrationInput = {
  agentId: string;
  integrationKey: string;
  installedBy: string | null;
  config?: Record<string, unknown> | null;
};

type SyncAgentIntegrationToolsInput = {
  integrationId: string;
  tools: Array<{
    toolKey: string;
    toolName: string;
    toolKind: string;
    riskLevel: string;
    executionMode: string;
    supportsImmediateExecution: boolean;
    rawDescriptor?: Record<string, unknown>;
  }>;
};

type UpdateAgentToolBindingInput = {
  agentId: string;
  integrationId: string;
  integrationToolId: string;
  status: string;
  executionPolicy: string;
  triggerPolicy: string;
  createdBy: string | null;
};

export function createDrizzleAgentOsManagedIntegrationsAdapter(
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
          and(eq(agentOsAdmins.agentId, agentId), eq(agentOsAdmins.userId, userId))
        )
        .limit(1);

      return Boolean((rows as Array<{ id?: string }>)[0]?.id);
    },

    async listAgentIntegrations(input: { agentId: string }) {
      const rows = (await database
        .select({
          integration: {
            id: agentOsIntegrations.id,
            agentId: agentOsIntegrations.agentId,
            integrationKey: agentOsIntegrations.integrationKey,
            status: agentOsIntegrations.status,
            installationState: agentOsIntegrations.installationState,
            healthState: agentOsIntegrations.healthState,
          },
          tool: {
            id: agentOsIntegrationTools.id,
            toolKey: agentOsIntegrationTools.toolKey,
            toolName: agentOsIntegrationTools.toolName,
            status: agentOsToolBindings.status,
          },
        })
        .from(agentOsIntegrations)
        .leftJoin(
          agentOsIntegrationTools,
          eq(agentOsIntegrationTools.integrationId, agentOsIntegrations.id)
        )
        .leftJoin(
          agentOsToolBindings,
          and(
            eq(agentOsToolBindings.integrationId, agentOsIntegrations.id),
            eq(agentOsToolBindings.integrationToolId, agentOsIntegrationTools.id),
            eq(agentOsToolBindings.agentId, input.agentId)
          )
        )
        .where(eq(agentOsIntegrations.agentId, input.agentId))) as RawListRow[];
      const grouped = new Map<
        string,
        ListedIntegrationRow & { tools: ListedToolRow[] }
      >();

      for (const row of rows) {
        if (row.integration.agentId !== input.agentId) {
          continue;
        }

        const existing =
          grouped.get(row.integration.id) ??
          Object.assign({}, row.integration, { tools: [] as ListedToolRow[] });

        if (row.tool) {
          existing.tools.push({
            ...row.tool,
            status: row.tool.status ?? undefined,
          });
        }

        grouped.set(row.integration.id, existing);
      }

      return Array.from(grouped.values());
    },

    async installAgentIntegration(input: InstallAgentIntegrationInput) {
      const insertQuery = database.insert(agentOsIntegrations).values({
        agentId: input.agentId,
        integrationKey: input.integrationKey,
        providerKind: "mcp",
        installMode: "managed_wrapper",
        config: input.config ?? null,
        installedBy: input.installedBy,
      }) as
        | Promise<Array<{ id?: string }>>
        | { $returningId: () => Promise<Array<{ id?: string }>> };

      const result =
        "$returningId" in insertQuery
          ? await insertQuery.$returningId()
          : await insertQuery;

      return { integrationId: result[0]?.id ?? "" };
    },

    async syncAgentIntegrationTools(input: SyncAgentIntegrationToolsInput) {
      await database.insert(agentOsIntegrationTools).values(
        input.tools.map((tool) => ({
          integrationId: input.integrationId,
          toolKey: tool.toolKey,
          toolName: tool.toolName,
          toolKind: tool.toolKind,
          riskLevel: tool.riskLevel,
          executionMode: tool.executionMode,
          supportsImmediateExecution: tool.supportsImmediateExecution,
          rawDescriptor: tool.rawDescriptor ?? null,
        }))
      );
    },

    async recheckAgentIntegration(input: {
      agentId: string;
      integrationId: string;
    }) {
      await database
        .update(agentOsIntegrations)
        .set({
          lastCheckedAt: new Date(),
        })
        .where(
          and(
            eq(agentOsIntegrations.agentId, input.agentId),
            eq(agentOsIntegrations.id, input.integrationId)
          )
        );

      return {
        integrationId: input.integrationId,
        installationState: "ready",
        healthState: "ok",
      };
    },

    async updateAgentToolBinding(input: UpdateAgentToolBindingInput) {
      const insertQuery = database.insert(agentOsToolBindings).values({
        agentId: input.agentId,
        integrationId: input.integrationId,
        integrationToolId: input.integrationToolId,
        status: input.status,
        executionPolicy: input.executionPolicy,
        triggerPolicy: input.triggerPolicy,
        createdBy: input.createdBy,
      }) as
        | Promise<Array<{ id?: string }>>
        | { $returningId: () => Promise<Array<{ id?: string }>> };

      const result =
        "$returningId" in insertQuery
          ? await insertQuery.$returningId()
          : await insertQuery;

      return {
        bindingId: result[0]?.id ?? input.integrationToolId,
      };
    },
  };
}
