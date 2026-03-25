import { NextRequest, NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { aiUsageLogs, user } from "@/lib/db/schema";
import { requirePermission } from "@/lib/admin-auth";

export async function GET(req: NextRequest) {
  const admin = await requirePermission("canViewUserUsage");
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

  // Per-user, per-model token aggregation from ai_usage_logs
  const rows = await db
    .select({
      userId: aiUsageLogs.userId,
      userName: user.name,
      userPhone: user.phoneNumber,
      model: aiUsageLogs.model,
      conversationCount: sql<number>`COUNT(DISTINCT ${aiUsageLogs.conversationId})`.mapWith(Number),
      messageCount: sql<number>`COUNT(${aiUsageLogs.id})`.mapWith(Number),
      promptTokens: sql<number>`COALESCE(SUM(${aiUsageLogs.promptTokens}), 0)`.mapWith(Number),
      completionTokens: sql<number>`COALESCE(SUM(${aiUsageLogs.completionTokens}), 0)`.mapWith(Number),
      gatewayCost: sql<number>`COALESCE(SUM(${aiUsageLogs.gatewayCost}), 0)`.mapWith(Number),
    })
    .from(aiUsageLogs)
    .leftJoin(user, sql`${user.id} = ${aiUsageLogs.userId}`)
    .where(
      sql`DATE(CONVERT_TZ(${aiUsageLogs.createdAt}, '+00:00', '+08:00')) >= ${from} AND DATE(CONVERT_TZ(${aiUsageLogs.createdAt}, '+00:00', '+08:00')) <= ${to}`
    )
    .groupBy(
      aiUsageLogs.userId,
      user.name,
      user.phoneNumber,
      aiUsageLogs.model
    );

  // Aggregate per user across all models
  const userMap: Record<string, {
    userId: string;
    userName: string | null;
    userPhone: string | null;
    conversationCount: number;
    messageCount: number;
    promptTokens: number;
    completionTokens: number;
    cost: number;
    models: Record<string, { promptTokens: number; completionTokens: number; cost: number; conversationCount: number }>;
  }> = {};

  for (const r of rows) {
    if (!userMap[r.userId]) {
      userMap[r.userId] = {
        userId: r.userId,
        userName: r.userName,
        userPhone: r.userPhone,
        conversationCount: 0,
        messageCount: 0,
        promptTokens: 0,
        completionTokens: 0,
        cost: 0,
        models: {},
      };
    }
    const u = userMap[r.userId];
    const cost = r.gatewayCost;
    u.conversationCount += r.conversationCount;
    u.messageCount += r.messageCount;
    u.promptTokens += r.promptTokens;
    u.completionTokens += r.completionTokens;
    u.cost += cost;

    if (r.model) {
      u.models[r.model] = {
        promptTokens: r.promptTokens,
        completionTokens: r.completionTokens,
        cost,
        conversationCount: r.conversationCount,
      };
    }
  }

  const users = Object.values(userMap).sort((a, b) => b.cost - a.cost);

  const totalPromptTokens = users.reduce((sum, u) => sum + u.promptTokens, 0);
  const totalCompletionTokens = users.reduce((sum, u) => sum + u.completionTokens, 0);
  const totalCost = users.reduce((sum, u) => sum + u.cost, 0);
  const totalConversations = users.reduce((sum, u) => sum + u.conversationCount, 0);

  return NextResponse.json({
    summary: {
      totalUsers: users.length,
      totalConversations,
      totalPromptTokens,
      totalCompletionTokens,
      totalCost,
    },
    users,
  });
}
