import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { teamMembers } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string; userId: string }> }
) {
  const { id: teamId, userId: targetUserId } = await params;
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Get current user's membership
  const [currentMembership] = await db
    .select()
    .from(teamMembers)
    .where(
      and(
        eq(teamMembers.teamId, teamId),
        eq(teamMembers.userId, user.id)
      )
    );

  if (!currentMembership) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const isSelf = user.id === targetUserId;
  const isOwner = currentMembership.role === "owner";

  // Owner cannot leave their own team
  if (isSelf && isOwner) {
    return NextResponse.json(
      { error: "团队拥有者不能退出团队，请先转让或删除团队" },
      { status: 400 }
    );
  }

  // Non-owner can only remove themselves
  if (!isSelf && !isOwner) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await db
    .delete(teamMembers)
    .where(
      and(
        eq(teamMembers.teamId, teamId),
        eq(teamMembers.userId, targetUserId)
      )
    );

  return NextResponse.json({ success: true });
}
