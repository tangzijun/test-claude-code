import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import {
  teams,
  teamMembers,
  user as userTable,
} from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Verify user is a member
  const [membership] = await db
    .select()
    .from(teamMembers)
    .where(
      and(
        eq(teamMembers.teamId, id),
        eq(teamMembers.userId, user.id)
      )
    );

  if (!membership) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const [team] = await db
    .select()
    .from(teams)
    .where(eq(teams.id, id));

  if (!team) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Get all members with user info
  const members = await db
    .select({
      id: teamMembers.id,
      userId: teamMembers.userId,
      userName: userTable.name,
      role: teamMembers.role,
      joinedAt: teamMembers.joinedAt,
    })
    .from(teamMembers)
    .innerJoin(userTable, eq(teamMembers.userId, userTable.id))
    .where(eq(teamMembers.teamId, id));

  const serializedMembers = members.map((m) => ({
    ...m,
    joinedAt: m.joinedAt.toISOString(),
  }));

  return NextResponse.json({
    ...team,
    createdAt: team.createdAt.toISOString(),
    updatedAt: team.updatedAt.toISOString(),
    members: serializedMembers,
    currentUserRole: membership.role,
    currentUserId: user.id,
  });
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Verify owner
  const [membership] = await db
    .select()
    .from(teamMembers)
    .where(
      and(
        eq(teamMembers.teamId, id),
        eq(teamMembers.userId, user.id),
        eq(teamMembers.role, "owner")
      )
    );

  if (!membership) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const { name, description } = body;

  await db
    .update(teams)
    .set({
      ...(name !== undefined ? { name: name.trim() } : {}),
      ...(description !== undefined
        ? { description: description?.trim() || null }
        : {}),
      updatedAt: new Date(),
    })
    .where(eq(teams.id, id));

  const [updated] = await db
    .select()
    .from(teams)
    .where(eq(teams.id, id));

  return NextResponse.json(updated);
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Verify owner
  const [membership] = await db
    .select()
    .from(teamMembers)
    .where(
      and(
        eq(teamMembers.teamId, id),
        eq(teamMembers.userId, user.id),
        eq(teamMembers.role, "owner")
      )
    );

  if (!membership) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await db.delete(teams).where(eq(teams.id, id));

  return NextResponse.json({ success: true });
}
