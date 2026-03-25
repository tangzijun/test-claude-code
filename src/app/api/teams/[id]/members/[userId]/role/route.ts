import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { teamMembers } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { verifyTeamOwner } from "@/lib/team-auth";

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string; userId: string }> }
) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: teamId, userId: targetUserId } = await params;

  // Only owner can change roles
  const ownership = await verifyTeamOwner(teamId, user.id);
  if (!ownership) {
    return NextResponse.json({ error: "Owner only" }, { status: 403 });
  }

  // Cannot change own role
  if (user.id === targetUserId) {
    return NextResponse.json(
      { error: "不能修改自己的角色" },
      { status: 400 }
    );
  }

  const { role } = await req.json();
  if (role !== "admin" && role !== "member") {
    return NextResponse.json(
      { error: "角色只能设为 admin 或 member" },
      { status: 400 }
    );
  }

  // Verify target is a member of the team and not the owner
  const [targetMembership] = await db
    .select()
    .from(teamMembers)
    .where(
      and(
        eq(teamMembers.teamId, teamId),
        eq(teamMembers.userId, targetUserId)
      )
    );

  if (!targetMembership) {
    return NextResponse.json({ error: "成员不存在" }, { status: 404 });
  }

  if (targetMembership.role === "owner") {
    return NextResponse.json(
      { error: "不能修改拥有者的角色" },
      { status: 400 }
    );
  }

  await db
    .update(teamMembers)
    .set({ role })
    .where(
      and(
        eq(teamMembers.teamId, teamId),
        eq(teamMembers.userId, targetUserId)
      )
    );

  return NextResponse.json({ success: true });
}
