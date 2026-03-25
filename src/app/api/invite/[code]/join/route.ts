import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { teams, teamMembers } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params;
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [team] = await db
    .select()
    .from(teams)
    .where(eq(teams.inviteCode, code));

  if (!team) {
    return NextResponse.json(
      { error: "邀请链接无效或已过期" },
      { status: 404 }
    );
  }

  // Check if already a member
  const [existing] = await db
    .select()
    .from(teamMembers)
    .where(
      and(
        eq(teamMembers.teamId, team.id),
        eq(teamMembers.userId, user.id)
      )
    );

  if (existing) {
    return NextResponse.json({ orgId: team.id, alreadyMember: true });
  }

  await db.insert(teamMembers).values({
    teamId: team.id,
    userId: user.id,
    role: "member",
  });

  return NextResponse.json({ orgId: team.id });
}
