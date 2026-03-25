import { and, eq } from "drizzle-orm";
import { agentOsDb } from "./agent-os-db";
import { agentOsContacts } from "./agent-os-schema";
import type { ContactDirectoryPort } from "@/lib/agent-os-application/ports/contact-directory-port";
import type { ContactChannelSet, ResolvedTargetContact } from "@/lib/agent-os-core/contracts";

type DrizzleDatabase = Pick<typeof agentOsDb, "select">;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function mapChannels(metadata: unknown): ContactChannelSet {
  if (!isRecord(metadata)) {
    return {};
  }

  const externalIds =
    isRecord(metadata.externalIds)
      ? Object.fromEntries(
          Object.entries(metadata.externalIds).filter(
            (entry): entry is [string, string] => typeof entry[1] === "string"
          )
        )
      : undefined;

  return {
    email: typeof metadata.email === "string" ? metadata.email : null,
    phone: typeof metadata.phone === "string" ? metadata.phone : null,
    externalIds,
  };
}

function mapResolvedTargetContact(row: {
  id: string;
  name: string;
  status: string;
  metadata: unknown;
}): ResolvedTargetContact {
  return {
    id: row.id,
    name: row.name,
    status:
      row.status === "blocked" || row.status === "inactive" ? row.status : "active",
    channels: mapChannels(row.metadata),
    metadata: isRecord(row.metadata) ? row.metadata : undefined,
  };
}

export function createDrizzleContactDirectoryAdapter(
  database: DrizzleDatabase = agentOsDb
): ContactDirectoryPort {
  return {
    async findByName({ agentId, query }) {
      const rows = await database
        .select({
          id: agentOsContacts.id,
          name: agentOsContacts.name,
          status: agentOsContacts.status,
          metadata: agentOsContacts.metadata,
        })
        .from(agentOsContacts)
        .where(
          and(
            eq(agentOsContacts.agentId, agentId),
            eq(agentOsContacts.name, query)
          )
        );

      return rows.map(mapResolvedTargetContact);
    },
  };
}
