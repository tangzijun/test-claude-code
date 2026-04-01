import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { conversations, skills } from "@/lib/db/schema";
import { requireOrgMember } from "@/lib/org-member";
import { eq, desc, and } from "drizzle-orm";

export async function GET(req: Request) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const orgId = searchParams.get("orgId")?.trim();
  const agentId = searchParams.get("agentId")?.trim();
  const limit = searchParams.get("limit");

  if (!orgId) {
    return NextResponse.json({ error: "orgId is required" }, { status: 400 });
  }

  await requireOrgMember(user.id, orgId);

  const conditions = [
    eq(conversations.userId, user.id),
    eq(conversations.orgId, orgId),
  ];
  if (agentId) conditions.push(eq(conversations.agentId, agentId));

  const baseQuery = db
    .select({
      id: conversations.id,
      title: conversations.title,
      orgId: conversations.orgId,
      agentId: conversations.agentId,
      updatedAt: conversations.updatedAt,
    })
    .from(conversations)
    .where(and(...conditions))
    .orderBy(desc(conversations.updatedAt));

  const result = limit ? await baseQuery.limit(Number(limit)) : await baseQuery;
  return NextResponse.json(result);
}

export async function POST(req: Request) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body: {
    orgId?: string;
    agentId?: string;
    model?: string;
  } = await req.json();

  const orgId = body.orgId;
  const agentId = body.agentId;

  if (!orgId || !agentId) {
    return NextResponse.json(
      { error: "orgId and agentId are required" },
      { status: 400 }
    );
  }

  await requireOrgMember(user.id, orgId);

  let resolvedModel: string | null = body.model ?? null;

  const [skill] = await db
    .select()
    .from(skills)
    .where(eq(skills.id, agentId));
  if (!skill || skill.orgId !== orgId) {
    return NextResponse.json({ error: "Agent not found" }, { status: 404 });
  }

  if (skill.model) {
    resolvedModel = skill.model;
  }

  const conversationId = crypto.randomUUID();
  await db.insert(conversations).values({
    id: conversationId,
    userId: user.id,
    orgId,
    agentId,
    model: resolvedModel,
  });
  const [conversation] = await db
    .select()
    .from(conversations)
    .where(eq(conversations.id, conversationId));

  return NextResponse.json(conversation);
}
