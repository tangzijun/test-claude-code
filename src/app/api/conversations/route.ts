import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/lib/db";
import { conversations, skills } from "@/lib/db/schema";
import { eq, desc, and } from "drizzle-orm";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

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
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { skillId }: { skillId?: string } = await req.json();

  // If a skillId is provided, verify ownership
  if (skillId) {
    const [skill] = await db
      .select()
      .from(skills)
      .where(and(eq(skills.id, skillId), eq(skills.userId, user.id)));

    if (!skill) {
      return NextResponse.json({ error: "Skill not found" }, { status: 404 });
    }
  }

  const [conversation] = await db
    .insert(conversations)
    .values({
      userId: user.id,
      skillId: skillId ?? null,
    })
    .returning();

  return NextResponse.json(conversation);
}
