import { NextRequest, NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  conversations,
  skillDocuments,
  chatAttachments,
  skills,
  user,
  teams,
} from "@/lib/db/schema";
import { requirePermission } from "@/lib/admin-auth";

export async function GET(req: NextRequest) {
  const admin = await requirePermission("canViewUsageStats");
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

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const dateFilter = (table: { createdAt: any }) =>
    sql`DATE(CONVERT_TZ(${table.createdAt}, '+00:00', '+08:00')) >= ${from} AND DATE(CONVERT_TZ(${table.createdAt}, '+00:00', '+08:00')) <= ${to}`;

  // Run queries sequentially to avoid exhausting DB connections
  const activeUsersDaily = await db
    .select({
      date: sql<string>`DATE(CONVERT_TZ(${conversations.createdAt}, '+00:00', '+08:00'))`,
      count: sql<number>`COUNT(DISTINCT ${conversations.userId})`.mapWith(Number),
    })
    .from(conversations)
    .where(dateFilter(conversations))
    .groupBy(sql`DATE(CONVERT_TZ(${conversations.createdAt}, '+00:00', '+08:00'))`);

  const convosDaily = await db
    .select({
      date: sql<string>`DATE(CONVERT_TZ(${conversations.createdAt}, '+00:00', '+08:00'))`,
      count: sql<number>`COUNT(*)`.mapWith(Number),
    })
    .from(conversations)
    .where(dateFilter(conversations))
    .groupBy(sql`DATE(CONVERT_TZ(${conversations.createdAt}, '+00:00', '+08:00'))`);

  const skillDocsDaily = await db
    .select({
      date: sql<string>`DATE(CONVERT_TZ(${skillDocuments.createdAt}, '+00:00', '+08:00'))`,
      count: sql<number>`COUNT(*)`.mapWith(Number),
    })
    .from(skillDocuments)
    .where(dateFilter(skillDocuments))
    .groupBy(sql`DATE(CONVERT_TZ(${skillDocuments.createdAt}, '+00:00', '+08:00'))`);

  const chatUploadsDaily = await db
    .select({
      date: sql<string>`DATE(CONVERT_TZ(${chatAttachments.createdAt}, '+00:00', '+08:00'))`,
      count: sql<number>`COUNT(*)`.mapWith(Number),
    })
    .from(chatAttachments)
    .where(dateFilter(chatAttachments))
    .groupBy(sql`DATE(CONVERT_TZ(${chatAttachments.createdAt}, '+00:00', '+08:00'))`);

  const skillsCreatedDaily = await db
    .select({
      date: sql<string>`DATE(CONVERT_TZ(${skills.createdAt}, '+00:00', '+08:00'))`,
      count: sql<number>`COUNT(*)`.mapWith(Number),
    })
    .from(skills)
    .where(dateFilter(skills))
    .groupBy(sql`DATE(CONVERT_TZ(${skills.createdAt}, '+00:00', '+08:00'))`);

  const newUsersDaily = await db
    .select({
      date: sql<string>`DATE(CONVERT_TZ(${user.createdAt}, '+00:00', '+08:00'))`,
      count: sql<number>`COUNT(*)`.mapWith(Number),
    })
    .from(user)
    .where(dateFilter(user))
    .groupBy(sql`DATE(CONVERT_TZ(${user.createdAt}, '+00:00', '+08:00'))`);

  const newTeamsDaily = await db
    .select({
      date: sql<string>`DATE(CONVERT_TZ(${teams.createdAt}, '+00:00', '+08:00'))`,
      count: sql<number>`COUNT(*)`.mapWith(Number),
    })
    .from(teams)
    .where(dateFilter(teams))
    .groupBy(sql`DATE(CONVERT_TZ(${teams.createdAt}, '+00:00', '+08:00'))`);

  // Summary active users: DISTINCT across the whole range (not sum of daily)
  const [summaryRow] = await db
    .select({
      count: sql<number>`COUNT(DISTINCT ${conversations.userId})`.mapWith(Number),
    })
    .from(conversations)
    .where(dateFilter(conversations));

  // Global totals (not date-range-dependent)
  const [totalUsersRow] = await db
    .select({ count: sql<number>`COUNT(*)`.mapWith(Number) })
    .from(user);

  const [totalTeamsRow] = await db
    .select({ count: sql<number>`COUNT(*)`.mapWith(Number) })
    .from(teams);

  // Helper: rows array → { "2026-03-01": 5, ... }
  const toMap = (rows: { date: string; count: number }[]) => {
    const m: Record<string, number> = {};
    for (const r of rows) {
      m[String(r.date).slice(0, 10)] = r.count;
    }
    return m;
  };

  const activeUsersMap = toMap(activeUsersDaily);
  const convosMap = toMap(convosDaily);
  const skillDocsMap = toMap(skillDocsDaily);
  const chatUploadsMap = toMap(chatUploadsDaily);
  const skillCreationsMap = toMap(skillsCreatedDaily);
  const newUsersMap = toMap(newUsersDaily);
  const newOrgsMap = toMap(newTeamsDaily);

  // Enumerate all dates in [from, to]
  const dates: string[] = [];
  const start = new Date(from + "T00:00:00");
  const end = new Date(to + "T00:00:00");
  const pad = (n: number) => String(n).padStart(2, "0");
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    dates.push(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`);
  }

  const daily = dates.map((date) => ({
    date,
    activeUsers: activeUsersMap[date] ?? 0,
    newUsers: newUsersMap[date] ?? 0,
    newOrgs: newOrgsMap[date] ?? 0,
    conversations: convosMap[date] ?? 0,
    fileUploads: (skillDocsMap[date] ?? 0) + (chatUploadsMap[date] ?? 0),
    skillsCreated: skillCreationsMap[date] ?? 0,
  }));

  const sumField = (field: "conversations" | "fileUploads" | "skillsCreated" | "newUsers" | "newOrgs") =>
    daily.reduce((acc, d) => acc + d[field], 0);

  const summary = {
    totalUsers: totalUsersRow.count,
    totalOrgs: totalTeamsRow.count,
    activeUsers: summaryRow.count,
    newUsers: sumField("newUsers"),
    newOrgs: sumField("newOrgs"),
    conversations: sumField("conversations"),
    fileUploads: sumField("fileUploads"),
    skillsCreated: sumField("skillsCreated"),
  };

  return NextResponse.json({ summary, daily });
}
