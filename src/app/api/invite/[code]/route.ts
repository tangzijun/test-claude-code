import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { teams, teamMembers } from "@/lib/db/schema";
import { eq, and, sql } from "drizzle-orm";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params;

  const [team] = await db
    .select({
      id: teams.id,
      name: teams.name,
      description: teams.description,
      memberCount: sql<number>`(
        SELECT COUNT(*) FROM team_members
        WHERE team_id = ${teams.id}
      )`.mapWith(Number),
    })
    .from(teams)
    .where(eq(teams.inviteCode, code));

  if (!team) {
    return NextResponse.json(
      { error: "邀请链接无效或已过期" },
      { status: 404 }
    );
  }

  // Check if user is logged in
  const user = await getUser();
  if (!user) {
    // Return team info without membership status
    return NextResponse.json({
      orgId: team.id,
      orgName: team.name,
      orgDescription: team.description,
      memberCount: team.memberCount,
      needsLogin: true,
    });
  }

  // Check if already a member
  const [membership] = await db
    .select()
    .from(teamMembers)
    .where(
      and(
        eq(teamMembers.teamId, team.id),
        eq(teamMembers.userId, user.id)
      )
    );

  return NextResponse.json({
    orgId: team.id,
    orgName: team.name,
    orgDescription: team.description,
    memberCount: team.memberCount,
    alreadyMember: !!membership,
  });
}
