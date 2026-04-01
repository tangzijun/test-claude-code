import { NextResponse } from "next/server";
import { eq, asc } from "drizzle-orm";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  messages,
  chatAttachments,
  aiUsageLogs,
  conversationInputSnapshots,
} from "@/lib/db/schema";
import { requirePermission } from "@/lib/admin-auth";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requirePermission("canViewConversationStats");
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;

  const rows = await db
    .select({
      id: messages.id,
      role: messages.role,
      content: messages.content,
      createdAt: messages.createdAt,
    })
    .from(messages)
    .where(eq(messages.conversationId, id))
    .orderBy(asc(messages.createdAt));

  const attachments = await db
    .select({
      id: chatAttachments.id,
      fileName: chatAttachments.fileName,
      mediaType: chatAttachments.mediaType,
      textCharCount: chatAttachments.textCharCount,
      createdAt: chatAttachments.createdAt,
    })
    .from(chatAttachments)
    .where(eq(chatAttachments.conversationId, id))
    .orderBy(asc(chatAttachments.createdAt));

  const usageLogs = await db
    .select({
      id: aiUsageLogs.id,
      messageId: aiUsageLogs.messageId,
      model: aiUsageLogs.model,
      promptTokens: aiUsageLogs.promptTokens,
      completionTokens: aiUsageLogs.completionTokens,
      cacheReadTokens: aiUsageLogs.cacheReadTokens,
      cacheWriteTokens: aiUsageLogs.cacheWriteTokens,
      reasoningTokens: aiUsageLogs.reasoningTokens,
      gatewayCost: sql<number>`CAST(${aiUsageLogs.gatewayCost} AS DOUBLE)`.mapWith(Number),
      createdAt: aiUsageLogs.createdAt,
    })
    .from(aiUsageLogs)
    .where(eq(aiUsageLogs.conversationId, id))
    .orderBy(asc(aiUsageLogs.createdAt));

  const inputSnapshots = await db
    .select({
      id: conversationInputSnapshots.id,
      userMessageId: conversationInputSnapshots.userMessageId,
      userMessageContent: messages.content,
      model: conversationInputSnapshots.model,
      systemPrompt: conversationInputSnapshots.systemPrompt,
      inputMessages: conversationInputSnapshots.inputMessages,
      createdAt: conversationInputSnapshots.createdAt,
    })
    .from(conversationInputSnapshots)
    .leftJoin(messages, eq(conversationInputSnapshots.userMessageId, messages.id))
    .where(eq(conversationInputSnapshots.conversationId, id))
    .orderBy(asc(conversationInputSnapshots.createdAt));

  return NextResponse.json({
    messages: rows,
    attachments,
    usageLogs,
    inputSnapshots,
  });
}
