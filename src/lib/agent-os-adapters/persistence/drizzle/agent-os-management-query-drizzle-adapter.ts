import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { agentOsDb } from "./agent-os-db";
import {
  agentOsAdmins,
  agentOsAgents,
  agentOsApiKeys,
  agentOsContacts,
  agentOsIntegrations,
  agentOsPersonas,
  agentOsRuns,
  agentOsTasks,
} from "./agent-os-schema";

type DrizzleDatabase = Pick<typeof agentOsDb, "select">;

function createWorkspaceNavigation() {
  return {
    contacts: true,
    tasks: true,
    runs: true,
    integrations: true,
    apiKeys: true,
    settings: true,
  };
}

export function createDrizzleAgentOsManagementQueryAdapter(
  database: DrizzleDatabase = agentOsDb
) {
  return {
    async listManageableAgents(input: { userId: string }) {
      const manageableRows = await database
        .select({
          agentId: agentOsAdmins.agentId,
        })
        .from(agentOsAdmins)
        .where(eq(agentOsAdmins.userId, input.userId));

      const agentIds = manageableRows.map((row) => row.agentId);
      if (agentIds.length === 0) {
        return [];
      }

      const agents = await database
        .select({
          id: agentOsAgents.id,
          name: agentOsAgents.name,
          status: agentOsAgents.status,
          summary: agentOsPersonas.identity,
        })
        .from(agentOsAgents)
        .leftJoin(
          agentOsPersonas,
          and(
            eq(agentOsPersonas.agentId, agentOsAgents.id),
            eq(agentOsPersonas.isCurrent, true)
          )
        )
        .where(inArray(agentOsAgents.id, agentIds))
        .orderBy(desc(agentOsAgents.updatedAt));

      const contactCounts = await database
        .select({
          agentId: agentOsContacts.agentId,
          count: sql<number>`count(*)`,
        })
        .from(agentOsContacts)
        .where(inArray(agentOsContacts.agentId, agentIds))
        .groupBy(agentOsContacts.agentId);

      const taskCounts = await database
        .select({
          agentId: agentOsTasks.agentId,
          count: sql<number>`count(*)`,
        })
        .from(agentOsTasks)
        .where(inArray(agentOsTasks.agentId, agentIds))
        .groupBy(agentOsTasks.agentId);

      const lastActivityRows = await database
        .select({
          agentId: agentOsRuns.agentId,
          lastActivityAt: sql<Date | null>`max(${agentOsRuns.createdAt})`,
        })
        .from(agentOsRuns)
        .where(inArray(agentOsRuns.agentId, agentIds))
        .groupBy(agentOsRuns.agentId);

      const contactCountByAgent = new Map(
        contactCounts.map((row) => [row.agentId, Number(row.count)])
      );
      const taskCountByAgent = new Map(
        taskCounts.map((row) => [row.agentId, Number(row.count)])
      );
      const lastActivityByAgent = new Map(
        lastActivityRows.map((row) => [row.agentId, row.lastActivityAt ?? null])
      );

      return agents.map((row) => ({
        id: row.id,
        name: row.name,
        summary: row.summary ?? null,
        status: row.status,
        contactCount: contactCountByAgent.get(row.id) ?? 0,
        taskCount: taskCountByAgent.get(row.id) ?? 0,
        lastActivityAt: lastActivityByAgent.get(row.id) ?? null,
      }));
    },

    async getAgentWorkspaceShell(input: { agentId: string; userId: string }) {
      const rows = await database
        .select({
          id: agentOsAgents.id,
          name: agentOsAgents.name,
          status: agentOsAgents.status,
          summary: agentOsPersonas.identity,
        })
        .from(agentOsAgents)
        .leftJoin(
          agentOsPersonas,
          and(
            eq(agentOsPersonas.agentId, agentOsAgents.id),
            eq(agentOsPersonas.isCurrent, true)
          )
        )
        .innerJoin(
          agentOsAdmins,
          and(
            eq(agentOsAdmins.agentId, agentOsAgents.id),
            eq(agentOsAdmins.userId, input.userId)
          )
        )
        .where(eq(agentOsAgents.id, input.agentId))
        .limit(1);

      const row = rows[0];
      if (!row) {
        return null;
      }

      return {
        agent: {
          id: row.id,
          name: row.name,
          summary: row.summary ?? null,
          status: row.status,
        },
        navigation: createWorkspaceNavigation(),
        capabilities: {
          canEdit: true,
          canManageApiKeys: true,
        },
      };
    },

    async listAgentContacts(input: { agentId: string; userId: string }) {
      const rows = await database
        .select({
          id: agentOsContacts.id,
          name: agentOsContacts.name,
          status: agentOsContacts.status,
          notes: agentOsContacts.notes,
          metadata: agentOsContacts.metadata,
          createdAt: agentOsContacts.createdAt,
          updatedAt: agentOsContacts.updatedAt,
        })
        .from(agentOsContacts)
        .where(eq(agentOsContacts.agentId, input.agentId))
        .orderBy(desc(agentOsContacts.updatedAt));

      return {
        items: rows.map((row) => ({
          id: row.id,
          name: row.name,
          summary: row.notes ?? null,
          lastMessagePreview: null,
          lastInteractedAt: row.updatedAt,
        })),
        selected: null,
        pageInfo: {
          total: rows.length,
          limit: rows.length || 20,
          offset: 0,
        },
      };
    },

    async listAgentTasks(input: { agentId: string; userId: string }) {
      const rows = await database
        .select({
          id: agentOsTasks.id,
          goal: agentOsTasks.goal,
          status: agentOsTasks.status,
          lastRunAt: agentOsTasks.lastRunAt,
          lastRunStatus: agentOsTasks.lastRunStatus,
          targetContactName: sql<string | null>`null`,
        })
        .from(agentOsTasks)
        .where(eq(agentOsTasks.agentId, input.agentId))
        .orderBy(desc(agentOsTasks.updatedAt));

      return {
        items: rows.map((row) => ({
          id: row.id,
          title: row.goal,
          status: row.status,
          targetContactName: row.targetContactName,
          lastRunAt: row.lastRunAt,
          lastRunSummary: row.lastRunStatus,
        })),
        selected: null,
        pageInfo: {
          total: rows.length,
          limit: rows.length || 20,
          offset: 0,
        },
      };
    },

    async listAgentRuns(input: { agentId: string; userId: string }) {
      const rows = await database
        .select({
          id: agentOsRuns.id,
          status: agentOsRuns.status,
          truthState: agentOsRuns.truthState,
          reasonCode: agentOsRuns.resultSummary,
          contactName: sql<string | null>`null`,
          taskTitle: sql<string | null>`null`,
          createdAt: agentOsRuns.createdAt,
        })
        .from(agentOsRuns)
        .where(eq(agentOsRuns.agentId, input.agentId))
        .orderBy(desc(agentOsRuns.createdAt));

      return {
        items: rows.map((row) => ({
          id: row.id,
          status: row.status,
          truthState: row.truthState,
          reasonCode: row.reasonCode,
          contactName: row.contactName,
          taskTitle: row.taskTitle,
          createdAt: row.createdAt,
        })),
        selected: null,
        pageInfo: {
          total: rows.length,
          limit: rows.length || 20,
          offset: 0,
        },
      };
    },

    async getAgentRunDetails(input: {
      agentId: string;
      runId: string;
      userId: string;
    }) {
      const rows = await database
        .select({
          id: agentOsRuns.id,
          truthState: agentOsRuns.truthState,
          resultSummary: agentOsRuns.resultSummary,
          status: agentOsRuns.status,
          summaryCode: agentOsRuns.resultSummary,
        })
        .from(agentOsRuns)
        .where(
          and(eq(agentOsRuns.agentId, input.agentId), eq(agentOsRuns.id, input.runId))
        )
        .limit(1);

      const row = rows[0];
      if (!row) {
        return null;
      }

      const memoryRows = await database
        .select({
          scope: agentOsRuns.truthState,
          summary: sql<string>`''`,
          contactId: agentOsRuns.contactId,
        })
        .from(agentOsRuns)
        .where(eq(agentOsRuns.id, input.runId));

      const auditRows = await database
        .select({
          eventType: sql<string>`''`,
          summary: sql<string | null>`null`,
          createdAt: agentOsRuns.createdAt,
        })
        .from(agentOsRuns)
        .where(eq(agentOsRuns.id, input.runId));

      return {
        id: row.id,
        outcome: {
          truthState: row.truthState,
          reasonCode: row.resultSummary,
          summary: row.resultSummary,
        },
        execution: {
          status: row.status,
          summaryCode: row.summaryCode,
        },
        memory: {
          suggestions: memoryRows.map((item) => ({
            scope: item.scope,
            summary: item.summary,
            contactId: item.contactId ?? undefined,
          })),
        },
        audit: {
          events: auditRows.map((item) => ({
            code: item.eventType,
            summary: item.summary,
            createdAt: item.createdAt,
          })),
        },
      };
    },

    async listAgentIntegrations(input: { agentId: string; userId: string }) {
      const rows = await database
        .select({
          id: agentOsIntegrations.id,
          integrationKey: agentOsIntegrations.integrationKey,
          status: agentOsIntegrations.status,
          installationState: agentOsIntegrations.installationState,
          healthState: agentOsIntegrations.healthState,
        })
        .from(agentOsIntegrations)
        .where(eq(agentOsIntegrations.agentId, input.agentId))
        .orderBy(desc(agentOsIntegrations.createdAt));

      return {
        items: rows.map((row) => ({
          id: row.id,
          integrationKey: row.integrationKey,
          status: row.status,
          installationState: row.installationState,
          healthState: row.healthState,
        })),
        selected: null,
        pageInfo: {
          total: rows.length,
          limit: rows.length || 20,
          offset: 0,
        },
      };
    },

    async listAgentApiKeys(input: { agentId: string; userId: string }) {
      const rows = await database
        .select({
          id: agentOsApiKeys.id,
          name: agentOsApiKeys.name,
          status: agentOsApiKeys.status,
          keyPrefix: agentOsApiKeys.keyPrefix,
          lastUsedAt: agentOsApiKeys.lastUsedAt,
          createdAt: agentOsApiKeys.createdAt,
        })
        .from(agentOsApiKeys)
        .where(eq(agentOsApiKeys.agentId, input.agentId))
        .orderBy(desc(agentOsApiKeys.createdAt));

      return {
        items: rows.map((row) => ({
          id: row.id,
          name: row.name,
          status: row.status,
          keyPrefix: row.keyPrefix,
          lastUsedAt: row.lastUsedAt,
          createdAt: row.createdAt,
        })),
        pageInfo: {
          total: rows.length,
          limit: rows.length || 20,
          offset: 0,
        },
      };
    },

    async getAgentSettings(input: { agentId: string; userId: string }) {
      const rows = await database
        .select({
          agentId: agentOsAgents.id,
          name: agentOsAgents.name,
          status: agentOsAgents.status,
          summary: agentOsPersonas.identity,
          identity: agentOsPersonas.identity,
          responsibilities: agentOsPersonas.responsibilities,
          rulesSummary: sql<string | null>`null`,
        })
        .from(agentOsAgents)
        .leftJoin(
          agentOsPersonas,
          and(
            eq(agentOsPersonas.agentId, agentOsAgents.id),
            eq(agentOsPersonas.isCurrent, true)
          )
        )
        .where(eq(agentOsAgents.id, input.agentId))
        .limit(1);

      const row = rows[0];
      if (!row) {
        return null;
      }

      return {
        agentId: row.agentId,
        name: row.name,
        summary: row.summary ?? null,
        status: row.status,
        persona: {
          identity: row.identity ?? row.name,
          responsibilities: Array.isArray(row.responsibilities)
            ? row.responsibilities.filter(
                (item): item is string => typeof item === "string"
              )
            : [],
          rulesSummary: row.rulesSummary ?? null,
        },
      };
    },
  };
}
