import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { skills } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { verifyTeamMembership, verifyTeamManager } from "@/lib/team-auth";
import { parseSkillMd } from "@/lib/skills/parser";
import { saveSkillVersion } from "@/lib/skills/versioning";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string; skillId: string }> }
) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: teamId, skillId } = await params;
  const membership = await verifyTeamMembership(teamId, user.id);
  if (!membership) {
    return NextResponse.json({ error: "Not a member" }, { status: 403 });
  }

  const [skill] = await db
    .select()
    .from(skills)
    .where(and(eq(skills.id, skillId), eq(skills.teamId, teamId)));

  if (!skill) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json(skill);
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string; skillId: string }> }
) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: teamId, skillId } = await params;
  const manager = await verifyTeamManager(teamId, user.id);
  if (!manager) {
    return NextResponse.json({ error: "Admin or owner only" }, { status: 403 });
  }

  const body = await req.json();
  const { name, description, systemPrompt, enabled, rawSkillMd, category } = body;

  // Toggle enabled only
  if (enabled !== undefined && name === undefined && rawSkillMd === undefined) {
    await db
      .update(skills)
      .set({ enabled, updatedAt: new Date() })
      .where(and(eq(skills.id, skillId), eq(skills.teamId, teamId)));

    const [updated] = await db
      .select()
      .from(skills)
      .where(and(eq(skills.id, skillId), eq(skills.teamId, teamId)));

    if (!updated) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json(updated);
  }

  // Save current version before updating
  await saveSkillVersion(skillId, user.id);

  // Full update
  let updateName: string, updateDescription: string | null, updateSystemPrompt: string | null, updateCategory: string | null;
  if (rawSkillMd !== undefined) {
    const parsed = parseSkillMd(rawSkillMd);
    updateName = parsed.metadata.name;
    updateDescription = parsed.metadata.description || null;
    updateSystemPrompt = parsed.instructions || null;
    updateCategory = parsed.metadata.category || null;
  } else {
    updateName = name?.trim();
    updateDescription = description || null;
    updateSystemPrompt = systemPrompt?.trim() || null;
    updateCategory = category !== undefined ? (category || null) : undefined as unknown as null;
  }

  const teamUpdate: Record<string, unknown> = {
    name: updateName,
    description: updateDescription,
    systemPrompt: updateSystemPrompt,
    updatedAt: new Date(),
  };
  if (updateCategory !== undefined) teamUpdate.category = updateCategory;

  await db
    .update(skills)
    .set(teamUpdate)
    .where(and(eq(skills.id, skillId), eq(skills.teamId, teamId)));

  const [updated] = await db
    .select()
    .from(skills)
    .where(and(eq(skills.id, skillId), eq(skills.teamId, teamId)));

  if (!updated) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json(updated);
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string; skillId: string }> }
) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: teamId, skillId } = await params;
  const manager = await verifyTeamManager(teamId, user.id);
  if (!manager) {
    return NextResponse.json({ error: "Admin or owner only" }, { status: 403 });
  }

  const [existing] = await db
    .select()
    .from(skills)
    .where(and(eq(skills.id, skillId), eq(skills.teamId, teamId)));

  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await db
    .delete(skills)
    .where(and(eq(skills.id, skillId), eq(skills.teamId, teamId)));

  return NextResponse.json({ success: true });
}
