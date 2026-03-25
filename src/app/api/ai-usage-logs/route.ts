import { NextRequest, NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { aiUsageLogs, user } from "@/lib/db/schema";
import { requirePermission } from "@/lib/admin-auth";

export async function GET(req: NextRequest) {
  const admin = await requirePermission("canViewAiUsageLogs");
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

  const rows = await db
    .select({
      id: aiUsageLogs.id,
      userId: aiUsageLogs.userId,
      userName: user.name,
      userPhone: user.phoneNumber,
      source: aiUsageLogs.source,
      messageId: aiUsageLogs.messageId,
      conversationId: aiUsageLogs.conversationId,
      model: aiUsageLogs.model,
      promptTokens: aiUsageLogs.promptTokens,
      completionTokens: aiUsageLogs.completionTokens,
      cacheReadTokens: aiUsageLogs.cacheReadTokens,
      cacheWriteTokens: aiUsageLogs.cacheWriteTokens,
      reasoningTokens: aiUsageLogs.reasoningTokens,
      generationId: aiUsageLogs.generationId,
      gatewayCost: sql<number>`CAST(${aiUsageLogs.gatewayCost} AS DOUBLE)`.mapWith(Number),
      marketCost: sql<number>`CAST(${aiUsageLogs.marketCost} AS DOUBLE)`.mapWith(Number),
      createdAt: aiUsageLogs.createdAt,
    })
    .from(aiUsageLogs)
    .leftJoin(user, sql`${user.id} = ${aiUsageLogs.userId}`)
    .where(
      sql`DATE(CONVERT_TZ(${aiUsageLogs.createdAt}, '+00:00', '+08:00')) >= ${from} AND DATE(CONVERT_TZ(${aiUsageLogs.createdAt}, '+00:00', '+08:00')) <= ${to}`
    )
    .orderBy(sql`${aiUsageLogs.createdAt} DESC`);

  const totalCost = rows.reduce((sum, r) => sum + (r.gatewayCost ?? 0), 0);
  const totalPromptTokens = rows.reduce((sum, r) => sum + (r.promptTokens ?? 0), 0);
  const totalCompletionTokens = rows.reduce((sum, r) => sum + (r.completionTokens ?? 0), 0);

  return NextResponse.json({
    summary: {
      totalRecords: rows.length,
      totalCost,
      totalPromptTokens,
      totalCompletionTokens,
    },
    logs: rows,
  });
}
