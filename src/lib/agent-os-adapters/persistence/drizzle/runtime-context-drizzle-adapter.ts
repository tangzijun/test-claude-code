import { and, desc, eq } from "drizzle-orm";
import { agentOsDb } from "./agent-os-db";
import {
  agentOsContacts,
  agentOsIntegrationTools,
  agentOsMemories,
  agentOsPersonas,
  agentOsAgents,
  agentOsToolBindings,
} from "./agent-os-schema";
import type {
  ContactPermissionCode,
  CurrentContactSnapshot,
  MemorySnapshot,
  PersonaSnapshot,
  ToolCapability,
} from "@/lib/agent-os-core/contracts";
import type { RuntimeContextPort } from "@/lib/agent-os-application/ports/runtime-context-port";

type DrizzleDatabase = Pick<typeof agentOsDb, "select">;

const CONTACT_PERMISSION_CODES: ContactPermissionCode[] = [
  "chat_use_self",
  "memory_use_self",
  "task_create_self",
  "target_other_contacts",
  "view_other_contacts",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function extractContactPermissions(metadata: unknown): ContactPermissionCode[] {
  if (!isRecord(metadata) || !Array.isArray(metadata.permissions)) {
    return ["chat_use_self"];
  }

  const allowed = metadata.permissions.filter((item): item is ContactPermissionCode =>
    typeof item === "string" && CONTACT_PERMISSION_CODES.includes(item as ContactPermissionCode)
  );

  return allowed.length > 0 ? allowed : ["chat_use_self"];
}

function mapPersona(row: {
  identity: string;
  responsibilities: unknown;
  focusAreas: unknown;
  adminRules: unknown;
  memoryPreferences: unknown;
}): PersonaSnapshot {
  const rulesSummary =
    isRecord(row.adminRules) && typeof row.adminRules.summary === "string"
      ? row.adminRules.summary
      : null;

  return {
    identity: row.identity,
    responsibilities: Array.isArray(row.responsibilities)
      ? row.responsibilities.filter((item): item is string => typeof item === "string")
      : [],
    focusAreas: Array.isArray(row.focusAreas)
      ? row.focusAreas.filter((item): item is string => typeof item === "string")
      : [],
    rulesSummary,
    memoryPreferences: isRecord(row.memoryPreferences)
      ? {
          retain: Array.isArray(row.memoryPreferences.retain)
            ? row.memoryPreferences.retain.filter((item): item is string => typeof item === "string")
            : undefined,
          avoid: Array.isArray(row.memoryPreferences.avoid)
            ? row.memoryPreferences.avoid.filter((item): item is string => typeof item === "string")
            : undefined,
        }
      : undefined,
  };
}

function mapCurrentContact(row: {
  id: string;
  name: string;
  status: string;
  notes: string | null;
  metadata: unknown;
}): CurrentContactSnapshot {
  return {
    id: row.id,
    name: row.name,
    status:
      row.status === "blocked" || row.status === "inactive" ? row.status : "active",
    permissions: extractContactPermissions(row.metadata),
    notes: row.notes,
    metadata: isRecord(row.metadata) ? row.metadata : undefined,
  };
}

function mapMemory(row: {
  id: string;
  scope: string;
  contactId: string | null;
  summary: string;
  sourceType: string;
  createdAt: Date;
}): MemorySnapshot {
  return {
    id: row.id,
    scope: row.scope === "contact" ? "contact" : "agent",
    contactId: row.contactId,
    summary: row.summary,
    sourceType: row.sourceType,
    createdAt: row.createdAt.toISOString(),
  };
}

function inferToolKind(toolKey: string): ToolCapability["kind"] {
  if (toolKey.includes("send") || toolKey.includes("email")) {
    return "deliver";
  }
  if (toolKey.includes("lookup") || toolKey.includes("read")) {
    return "read";
  }
  return "write";
}

function inferRequiredTargetFields(toolKey: string): string[] | undefined {
  if (toolKey.includes("email")) {
    return ["email"];
  }
  return undefined;
}

function mapToolCapability(row: {
  id: string;
  integrationId: string;
  integrationToolId: string;
  toolKey: string;
  executionPolicy: string;
  triggerPolicy: string;
}): ToolCapability {
  return {
    id: row.id,
    code: row.toolKey,
    kind: inferToolKind(row.toolKey),
    purpose: row.toolKey,
    requiredTargetFields: inferRequiredTargetFields(row.toolKey),
    constraints: {
      integrationId: row.integrationId,
      integrationToolId: row.integrationToolId,
      executionPolicy: row.executionPolicy,
      triggerPolicy: row.triggerPolicy,
    },
  };
}

export function createDrizzleRuntimeContextAdapter(
  database: DrizzleDatabase = agentOsDb
): RuntimeContextPort {
  return {
    async loadAgent({ agentId }) {
      const rows = await database
        .select({
          id: agentOsAgents.id,
          status: agentOsAgents.status,
          name: agentOsAgents.name,
        })
        .from(agentOsAgents)
        .where(eq(agentOsAgents.id, agentId))
        .limit(1);

      const agent = rows[0];
      if (!agent) {
        throw new Error(`Unknown agent: ${agentId}`);
      }

      return {
        id: agent.id,
        status: agent.status === "active" ? "active" : "inactive",
        name: agent.name,
        defaultToolCapabilityIds: [],
      };
    },

    async loadPersona({ agentId }) {
      const rows = await database
        .select({
          identity: agentOsPersonas.identity,
          responsibilities: agentOsPersonas.responsibilities,
          focusAreas: agentOsPersonas.focusAreas,
          adminRules: agentOsPersonas.adminRules,
          memoryPreferences: agentOsPersonas.memoryPreferences,
        })
        .from(agentOsPersonas)
        .where(
          and(
            eq(agentOsPersonas.agentId, agentId),
            eq(agentOsPersonas.isCurrent, true)
          )
        )
        .orderBy(desc(agentOsPersonas.version))
        .limit(1);

      const persona = rows[0];
      if (!persona) {
        throw new Error(`Unknown persona for agent: ${agentId}`);
      }

      return mapPersona(persona);
    },

    async loadCurrentContact({ agentId, contactId }) {
      const rows = await database
        .select({
          id: agentOsContacts.id,
          name: agentOsContacts.name,
          status: agentOsContacts.status,
          notes: agentOsContacts.notes,
          metadata: agentOsContacts.metadata,
        })
        .from(agentOsContacts)
        .where(
          and(
            eq(agentOsContacts.agentId, agentId),
            eq(agentOsContacts.id, contactId)
          )
        )
        .limit(1);

      const contact = rows[0];
      if (!contact) {
        throw new Error(`Unknown current contact: ${contactId}`);
      }

      return mapCurrentContact(contact);
    },

    async loadMemories({ agentId, currentContactId }) {
      const rows = await database
        .select({
          id: agentOsMemories.id,
          scope: agentOsMemories.scope,
          contactId: agentOsMemories.contactId,
          summary: agentOsMemories.summary,
          sourceType: agentOsMemories.sourceType,
          createdAt: agentOsMemories.createdAt,
        })
        .from(agentOsMemories)
        .where(eq(agentOsMemories.agentId, agentId))
        .orderBy(desc(agentOsMemories.createdAt));

      const mapped = rows.map(mapMemory);

      return {
        agentMemories: mapped.filter((item) => item.scope === "agent"),
        contactMemories: mapped.filter(
          (item) => item.scope === "contact" && item.contactId === currentContactId
        ),
      };
    },

    async loadToolCapabilities({ agentId }) {
      const rows = await database
        .select({
          id: agentOsToolBindings.id,
          integrationId: agentOsToolBindings.integrationId,
          integrationToolId: agentOsToolBindings.integrationToolId,
          toolKey: agentOsIntegrationTools.toolKey,
          executionPolicy: agentOsToolBindings.executionPolicy,
          triggerPolicy: agentOsToolBindings.triggerPolicy,
        })
        .from(agentOsToolBindings)
        .innerJoin(
          agentOsIntegrationTools,
          eq(agentOsIntegrationTools.id, agentOsToolBindings.integrationToolId)
        )
        .where(
          and(
            eq(agentOsToolBindings.agentId, agentId),
            eq(agentOsToolBindings.status, "enabled")
          )
        );

      return rows.map(mapToolCapability);
    },
  };
}
