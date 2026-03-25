import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { teams, teamMembers } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";
import crypto from "crypto";

export async function GET() {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rows = await db
    .select({
      id: teams.id,
      name: teams.name,
      description: teams.description,
      inviteCode: teams.inviteCode,
      role: teamMembers.role,
      createdAt: teams.createdAt,
      memberCount: sql<number>`(
        SELECT COUNT(*) FROM team_members
        WHERE team_id = ${teams.id}
      )`.mapWith(Number),
    })
    .from(teamMembers)
    .innerJoin(teams, eq(teamMembers.teamId, teams.id))
    .where(eq(teamMembers.userId, user.id));

  const serialized = rows.map((r) => ({
    ...r,
    createdAt: r.createdAt.toISOString(),
  }));

  return NextResponse.json(serialized);
}

export async function POST(req: Request) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const { name, description } = body;

  if (!name?.trim()) {
    return NextResponse.json(
      { error: "Name is required" },
      { status: 400 }
    );
  }

  const teamId = crypto.randomUUID();
  const inviteCode = crypto.randomBytes(6).toString("hex"); // 12 hex chars

  await db.insert(teams).values({
    id: teamId,
    name: name.trim(),
    description: description?.trim() || null,
    inviteCode,
  });

  await db.insert(teamMembers).values({
    teamId,
    userId: user.id,
    role: "owner",
  });

  const [team] = await db
    .select()
    .from(teams)
    .where(eq(teams.id, teamId));

  return NextResponse.json(team);
}
