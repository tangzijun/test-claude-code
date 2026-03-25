import { and, asc, eq } from "drizzle-orm";
import { agentOsDb } from "./agent-os-db";
import { agentOsMessages } from "./agent-os-schema";
import type { MessageQueryPort } from "@/lib/agent-os-application/ports/message-query-port";

type DrizzleDatabase = Pick<typeof agentOsDb, "select">;

export function createDrizzleMessageQueryAdapter(
  database: DrizzleDatabase = agentOsDb
): MessageQueryPort {
  return {
    async listMessages(input) {
      const rows = await database
        .select({
          role: agentOsMessages.role,
          content: agentOsMessages.content,
          messageType: agentOsMessages.messageType,
          createdAt: agentOsMessages.createdAt,
        })
        .from(agentOsMessages)
        .where(
          and(
            eq(agentOsMessages.agentId, input.agentId),
            eq(agentOsMessages.contactId, input.currentContactId)
          )
        )
        .orderBy(asc(agentOsMessages.createdAt));

      return rows.map((row) => ({
        role: row.role === "system" ? "system" : "user",
        content: row.content,
        messageType: row.messageType,
        createdAt: row.createdAt.toISOString(),
      }));
    },
  };
}
