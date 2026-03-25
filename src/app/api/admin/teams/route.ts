import { NextResponse } from "next/server";
import { eq, sql, count } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  teams,
  teamMembers,
  skills,
  mcpServers,
} from "@/lib/db/schema";
import { requirePermission } from "@/lib/admin-auth";

export async function GET() {
  const admin = await requirePermission("canManageTeams");
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const list = await db
    .select({
      id: teams.id,
      name: teams.name,
      description: teams.description,
      inviteCode: teams.inviteCode,
      createdAt: teams.createdAt,
      memberCount: count(teamMembers.id),
      skillCount:
        sql<number>`(SELECT COUNT(*) FROM skills WHERE skills.team_id = ${teams.id})`.as(
          "skillCount"
        ),
      mcpCount:
        sql<number>`(SELECT COUNT(*) FROM mcp_servers WHERE mcp_servers.team_id = ${teams.id})`.as(
          "mcpCount"
        ),
    })
    .from(teams)
    .leftJoin(
      teamMembers,
      eq(teams.id, teamMembers.teamId)
    )
    .groupBy(teams.id)
    .orderBy(sql`${teams.createdAt} DESC`);

  return NextResponse.json({ list });
}
