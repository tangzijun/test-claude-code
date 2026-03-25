import { NextRequest, NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { conversations, messages, user, chatAttachments, skills, aiUsageLogs } from "@/lib/db/schema";
import { requirePermission } from "@/lib/admin-auth";

export async function GET(req: NextRequest) {
  const admin = await requirePermission("canViewConversationStats");
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = req.nextUrl;
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  if (!from || !to) {
    return NextResponse.json(
      { error: "Missing from/to query params" },
      { status: 400 }
    );
  }

  // Query: per-conversation stats with token details
  const rows = await db
    .select({
      conversationId: conversations.id,
      title: conversations.title,
      model: conversations.model,
      skillName: skills.name,
      userName: user.name,
      userPhone: user.phoneNumber,
      createdAt: conversations.createdAt,
      inputChars: sql<number>`COALESCE(SUM(CASE WHEN ${messages.role} = 'user' THEN CHAR_LENGTH(${messages.content}) ELSE 0 END), 0)`.mapWith(Number),
      outputChars: sql<number>`COALESCE(SUM(CASE WHEN ${messages.role} = 'assistant' THEN CHAR_LENGTH(${messages.content}) ELSE 0 END), 0)`.mapWith(Number),
      messageCount: sql<number>`COUNT(${messages.id})`.mapWith(Number),
      promptTokens: sql<number>`COALESCE(SUM(${messages.promptTokens}), 0)`.mapWith(Number),
      completionTokens: sql<number>`COALESCE(SUM(${messages.completionTokens}), 0)`.mapWith(Number),
      gatewayCost: sql<number>`COALESCE((SELECT SUM(${aiUsageLogs.gatewayCost}) FROM ${aiUsageLogs} WHERE ${aiUsageLogs.conversationId} = ${conversations.id} AND DATE(CONVERT_TZ(${aiUsageLogs.createdAt}, '+00:00', '+08:00')) >= ${from} AND DATE(CONVERT_TZ(${aiUsageLogs.createdAt}, '+00:00', '+08:00')) <= ${to}), 0)`.mapWith(Number),
    })
    .from(conversations)
    .leftJoin(messages, sql`${messages.conversationId} = ${conversations.id}`)
    .leftJoin(user, sql`${user.id} = ${conversations.userId}`)
    .leftJoin(skills, sql`${skills.id} = ${conversations.skillId}`)
    .where(
      sql`DATE(CONVERT_TZ(${messages.createdAt}, '+00:00', '+08:00')) >= ${from} AND DATE(CONVERT_TZ(${messages.createdAt}, '+00:00', '+08:00')) <= ${to}`
    )
    .groupBy(conversations.id, conversations.title, conversations.model, skills.name, user.name, user.phoneNumber, conversations.createdAt)
    .orderBy(sql`${conversations.createdAt} DESC`);

  // File counts and text char counts per conversation (separate query to avoid cartesian product)
  const fileStats = await db
    .select({
      conversationId: chatAttachments.conversationId,
      fileCount: sql<number>`COUNT(*)`.mapWith(Number),
      fileChars: sql<number>`COALESCE(SUM(${chatAttachments.textCharCount}), 0)`.mapWith(Number),
    })
    .from(chatAttachments)
    .where(
      sql`${chatAttachments.conversationId} IN (SELECT DISTINCT c.id FROM conversations c INNER JOIN messages m ON m.conversation_id = c.id WHERE DATE(CONVERT_TZ(m.created_at, '+00:00', '+08:00')) >= ${from} AND DATE(CONVERT_TZ(m.created_at, '+00:00', '+08:00')) <= ${to})`
    )
    .groupBy(chatAttachments.conversationId);

  const fileCountMap: Record<string, number> = {};
  const fileCharsMap: Record<string, number> = {};
  for (const r of fileStats) {
    if (r.conversationId) {
      fileCountMap[r.conversationId] = r.fileCount;
      fileCharsMap[r.conversationId] = r.fileChars;
    }
  }

  // Summary totals
  const totalInputChars = rows.reduce((sum, r) => sum + r.inputChars, 0);
  const totalOutputChars = rows.reduce((sum, r) => sum + r.outputChars, 0);
  const totalConversations = rows.length;
  const totalMessages = rows.reduce((sum, r) => sum + r.messageCount, 0);
  const totalFiles = Object.values(fileCountMap).reduce((sum, n) => sum + n, 0);
  const totalFileChars = Object.values(fileCharsMap).reduce((sum, n) => sum + n, 0);
  const totalPromptTokens = rows.reduce((sum, r) => sum + r.promptTokens, 0);
  const totalCompletionTokens = rows.reduce((sum, r) => sum + r.completionTokens, 0);

  const conversationsWithCost = rows.map((r) => ({
    id: r.conversationId,
    title: r.title,
    model: r.model,
    skillName: r.skillName,
    userName: r.userName,
    userPhone: r.userPhone,
    createdAt: r.createdAt,
    inputChars: r.inputChars,
    outputChars: r.outputChars,
    messageCount: r.messageCount,
    fileCount: fileCountMap[r.conversationId] ?? 0,
    fileChars: fileCharsMap[r.conversationId] ?? 0,
    promptTokens: r.promptTokens,
    completionTokens: r.completionTokens,
    cost: r.gatewayCost,
  }));

  const totalCost = conversationsWithCost.reduce((sum, r) => sum + r.cost, 0);

  return NextResponse.json({
    summary: {
      totalConversations,
      totalMessages,
      totalInputChars,
      totalOutputChars,
      totalFiles,
      totalFileChars,
      totalPromptTokens,
      totalCompletionTokens,
      totalCost,
    },
    conversations: conversationsWithCost,
  });
}
