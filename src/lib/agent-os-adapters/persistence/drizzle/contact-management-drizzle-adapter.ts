import { and, eq } from "drizzle-orm";
import { agentOsDb } from "./agent-os-db";
import { agentOsAdmins, agentOsContacts } from "./agent-os-schema";

type DrizzleDatabase = Pick<typeof agentOsDb, "select" | "insert" | "update">;

const CONTACT_PERMISSION_CODES = [
  "chat_use_self",
  "memory_use_self",
  "task_create_self",
  "target_other_contacts",
  "view_other_contacts",
] as const;

type ContactPermissionCode = (typeof CONTACT_PERMISSION_CODES)[number];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function normalizePermissions(value: unknown): ContactPermissionCode[] {
  if (!Array.isArray(value)) {
    return ["chat_use_self"];
  }

  const permissions = value.filter(
    (item): item is ContactPermissionCode =>
      typeof item === "string" &&
      CONTACT_PERMISSION_CODES.includes(item as ContactPermissionCode)
  );

  return permissions.length > 0 ? permissions : ["chat_use_self"];
}

function mergeContactMetadata(input: {
  metadata?: Record<string, unknown> | null;
  permissions?: ContactPermissionCode[];
}) {
  const metadata = isRecord(input.metadata) ? { ...input.metadata } : {};
  const permissions = input.permissions ?? normalizePermissions(metadata.permissions);

  return {
    ...metadata,
    permissions,
  };
}

function splitContactMetadata(metadata: unknown) {
  const normalized = isRecord(metadata) ? { ...metadata } : {};
  const permissions = normalizePermissions(normalized.permissions);
  delete normalized.permissions;

  return {
    permissions,
    metadata: Object.keys(normalized).length > 0 ? normalized : null,
  };
}

function mapContact(row: {
  id: string;
  agentId: string;
  name: string;
  status: string;
  notes: string | null;
  metadata: unknown;
  createdAt: Date;
  updatedAt: Date;
}) {
  const { permissions, metadata } = splitContactMetadata(row.metadata);

  return {
    id: row.id,
    agentId: row.agentId,
    name: row.name,
    status: row.status,
    notes: row.notes,
    permissions,
    metadata,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function createDrizzleContactManagementAdapter(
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

    async listContacts({ agentId }: { agentId: string }) {
      const rows = await database
        .select({
          id: agentOsContacts.id,
          agentId: agentOsContacts.agentId,
          name: agentOsContacts.name,
          status: agentOsContacts.status,
          notes: agentOsContacts.notes,
          metadata: agentOsContacts.metadata,
          createdAt: agentOsContacts.createdAt,
          updatedAt: agentOsContacts.updatedAt,
        })
        .from(agentOsContacts)
        .where(eq(agentOsContacts.agentId, agentId));

      return rows.map(mapContact);
    },

    async getContact(input: { agentId: string; contactId: string }) {
      const rows = await database
        .select({
          id: agentOsContacts.id,
          agentId: agentOsContacts.agentId,
          name: agentOsContacts.name,
          status: agentOsContacts.status,
          notes: agentOsContacts.notes,
          metadata: agentOsContacts.metadata,
          createdAt: agentOsContacts.createdAt,
          updatedAt: agentOsContacts.updatedAt,
        })
        .from(agentOsContacts)
        .where(
          and(
            eq(agentOsContacts.agentId, input.agentId),
            eq(agentOsContacts.id, input.contactId)
          )
        )
        .limit(1);

      const row = rows[0];
      return row ? mapContact(row) : null;
    },

    async createContact(input: {
      agentId: string;
      createdBy: string;
      name: string;
      status?: string;
      notes?: string | null;
      metadata?: Record<string, unknown> | null;
      permissions?: ContactPermissionCode[];
    }) {
      const insertQuery = database
        .insert(agentOsContacts)
        .values({
          agentId: input.agentId,
          name: input.name,
          status: input.status ?? "active",
          notes: input.notes ?? null,
          metadata: mergeContactMetadata({
            metadata: input.metadata,
            permissions: input.permissions,
          }),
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
        throw new Error("Failed to create contact");
      }

      const createdContact = await this.getContact({
        agentId: input.agentId,
        contactId: id,
      });

      if (!createdContact) {
        throw new Error("Failed to load created contact");
      }

      return createdContact;
    },

    async updateContact(input: {
      agentId: string;
      contactId: string;
      patch: {
        name?: string;
        status?: string;
        notes?: string | null;
        metadata?: Record<string, unknown> | null;
        permissions?: ContactPermissionCode[];
      };
    }) {
      const existing = await this.getContact({
        agentId: input.agentId,
        contactId: input.contactId,
      });

      if (!existing) {
        return null;
      }

      const nextMetadata = mergeContactMetadata({
        metadata:
          input.patch.metadata === undefined ? existing.metadata : input.patch.metadata,
        permissions:
          input.patch.permissions === undefined
            ? existing.permissions
            : input.patch.permissions,
      });

      await database
        .update(agentOsContacts)
        .set({
          name: input.patch.name ?? existing.name,
          status: input.patch.status ?? existing.status,
          notes: input.patch.notes === undefined ? existing.notes : input.patch.notes,
          metadata: nextMetadata,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(agentOsContacts.agentId, input.agentId),
            eq(agentOsContacts.id, input.contactId)
          )
        );

      return this.getContact({
        agentId: input.agentId,
        contactId: input.contactId,
      });
    },
  };
}
