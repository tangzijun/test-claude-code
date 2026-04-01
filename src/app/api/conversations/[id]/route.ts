import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { conversations, skills } from "@/lib/db/schema";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  const [conversation] = await db
    .select({
      id: conversations.id,
      orgId: conversations.orgId,
      agentId: conversations.agentId,
      title: conversations.title,
      model: conversations.model,
      skill: {
        id: skills.id,
        name: skills.name,
        avatarId: skills.avatarId,
        jobTitle: skills.jobTitle,
        description: skills.description,
      },
    })
    .from(conversations)
    .leftJoin(skills, eq(conversations.agentId, skills.id))
    .where(and(eq(conversations.id, id), eq(conversations.userId, user.id)));

  if (!conversation) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json(conversation);
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const body = (await req.json()) as { title?: string | null };
  const nextTitle = body.title?.trim() || null;

  const [existingConversation] = await db
    .select({ id: conversations.id })
    .from(conversations)
    .where(and(eq(conversations.id, id), eq(conversations.userId, user.id)));

  if (!existingConversation) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await db
    .update(conversations)
    .set({ title: nextTitle, updatedAt: new Date() })
    .where(and(eq(conversations.id, id), eq(conversations.userId, user.id)));

  return NextResponse.json({ id, title: nextTitle });
}
