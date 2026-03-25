import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { conversations, skills, teamMembers } from "@/lib/db/schema";
import { eq, desc, and } from "drizzle-orm";

export async function GET() {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await db
    .select({
      id: conversations.id,
      title: conversations.title,
      skillId: conversations.skillId,
      skillName: skills.name,
      updatedAt: conversations.updatedAt,
    })
    .from(conversations)
    .leftJoin(skills, eq(conversations.skillId, skills.id))
    .where(eq(conversations.userId, user.id))
    .orderBy(desc(conversations.updatedAt));

  return NextResponse.json(result);
}

export async function POST(req: Request) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body: { skillId?: string; model?: string } = await req.json();

  // Verify skill access if provided (own skill or org member)
  if (body.skillId) {
    const [skill] = await db
      .select()
      .from(skills)
      .where(eq(skills.id, body.skillId));
    if (!skill) {
      return NextResponse.json({ error: "Skill not found" }, { status: 404 });
    }
    if (skill.userId !== user.id) {
      // Check if user is a member of the skill's team
      if (!skill.teamId) {
        return NextResponse.json({ error: "Skill not found" }, { status: 404 });
      }
      const [membership] = await db
        .select()
        .from(teamMembers)
        .where(
          and(
            eq(teamMembers.teamId, skill.teamId),
            eq(teamMembers.userId, user.id)
          )
        );
      if (!membership) {
        return NextResponse.json({ error: "Skill not found" }, { status: 404 });
      }
    }
  }

  const conversationId = crypto.randomUUID();
  await db.insert(conversations).values({
    id: conversationId,
    userId: user.id,
    skillId: body.skillId ?? null,
    model: body.model ?? null,
  });
  const [conversation] = await db
    .select()
    .from(conversations)
    .where(eq(conversations.id, conversationId));

  return NextResponse.json(conversation);
}
