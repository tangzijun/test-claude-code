import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { teams, teamMembers } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import crypto from "crypto";

export async function POST(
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

  const newCode = crypto.randomBytes(6).toString("hex");

  await db
    .update(teams)
    .set({ inviteCode: newCode, updatedAt: new Date() })
    .where(eq(teams.id, id));

  return NextResponse.json({ inviteCode: newCode });
}
