import { and, eq } from "drizzle-orm";
import { agentOsDb } from "./agent-os-db";
import { agentOsMessages, agentOsConversations } from "./agent-os-schema";
import type { MessageRecordPort } from "@/lib/agent-os-application/ports/message-record-port";

type DrizzleDatabase = Pick<typeof agentOsDb, "select" | "insert">;

async function findOrCreateConversation(input: {
  database: DrizzleDatabase;
  agentId: string;
  currentContactId: string;
}): Promise<string> {
  const rows = await input.database
    .select({
      id: agentOsConversations.id,
    })
    .from(agentOsConversations)
    .where(
      and(
        eq(agentOsConversations.agentId, input.agentId),
        eq(agentOsConversations.contactId, input.currentContactId),
        eq(agentOsConversations.status, "active")
      )
    )
    .limit(1);

  const existingConversationId = rows[0]?.id;
  if (existingConversationId) {
    return existingConversationId;
  }

  const insertQuery = input.database
    .insert(agentOsConversations)
    .values({
      agentId: input.agentId,
      contactId: input.currentContactId,
      status: "active",
      createdBy: null,
    }) as Promise<Array<{ id?: string }>> | { $returningId: () => Promise<Array<{ id?: string }>> };

  const insertedRows =
    "$returningId" in insertQuery
      ? await insertQuery.$returningId()
      : await insertQuery;

  const conversationId = insertedRows[0]?.id;
  if (!conversationId) {
    throw new Error("Failed to create conversation");
  }

  return conversationId;
}

export function createDrizzleMessageRecordAdapter(
  database: DrizzleDatabase = agentOsDb
): MessageRecordPort {
  return {
    async recordInteraction(input) {
      const conversationId = await findOrCreateConversation({
        database,
        agentId: input.agentId,
        currentContactId: input.currentContactId,
      });

      await database.insert(agentOsMessages).values([
        {
          agentId: input.agentId,
          conversationId,
          contactId: input.currentContactId,
          runId: null,
          role: "user",
          messageType: "text",
          title: null,
          content: input.userMessage.content,
          badge: null,
          emphasis: null,
          details: null,
          createdBy: null,
        },
        {
          agentId: input.agentId,
          conversationId,
          contactId: input.currentContactId,
          runId: null,
          role: "system",
          messageType: "run_outcome",
          title: null,
          content: input.outcome.truth.reasonCode,
          badge: input.outcome.truth.state,
          emphasis: null,
          details: {
            intentType: input.outcome.intent.type,
            truthState: input.outcome.truth.state,
          },
          createdBy: null,
        },
      ]);
    },
  };
}
