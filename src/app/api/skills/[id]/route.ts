import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { skills } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { hasAgentManagePermission, requireOrgMember } from "@/lib/org-member";
import {
  createSkillDirectory,
  writeSkillMd,
  writeSkillMdRaw,
  readSkillMdRaw,
  deleteSkillDirectory,
} from "@/lib/skills/filesystem";
import { getSkillDir } from "@/lib/skills/config";
import { parseSkillMd } from "@/lib/skills/parser";
import { saveSkillVersion } from "@/lib/skills/versioning";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const orgId = searchParams.get("orgId")?.trim();
  if (!orgId) {
    return NextResponse.json({ error: "orgId is required" }, { status: 400 });
  }

  await requireOrgMember(user.id, orgId);

  const [skill] = await db
    .select()
    .from(skills)
    .where(and(eq(skills.id, id), eq(skills.orgId, orgId)));

  if (!skill) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Read SKILL.md raw content if filesystem path exists
  let rawSkillMd: string | null = null;
  let instructions: string | null = null;
  if (skill.dirPath) {
    try {
      rawSkillMd = await readSkillMdRaw(user.id, skill.id);
      const parsed = parseSkillMd(rawSkillMd);
      instructions = parsed.instructions;
    } catch {
      // File may not exist yet for legacy skills
    }
  }

  return NextResponse.json({ ...skill, instructions, rawSkillMd });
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

  const body = await req.json();
  const orgId = body.orgId?.trim();
  const { name, description, systemPrompt, rawSkillMd, enabled, category, avatarId, jobTitle, model } = body;

  if (!orgId) {
    return NextResponse.json({ error: "orgId is required" }, { status: 400 });
  }

  const membership = await requireOrgMember(user.id, orgId);
  if (!hasAgentManagePermission(membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Toggle enabled only
  if (enabled !== undefined && rawSkillMd === undefined && name === undefined) {
    await db
      .update(skills)
      .set({ enabled, updatedAt: new Date() })
      .where(and(eq(skills.id, id), eq(skills.orgId, orgId)));

    const [updated] = await db
      .select()
      .from(skills)
      .where(and(eq(skills.id, id), eq(skills.orgId, orgId)));

    if (!updated) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json(updated);
  }

  // Save current version before updating
  await saveSkillVersion(id, user.id);

  // If rawSkillMd is provided, use raw edit mode
  if (rawSkillMd !== undefined) {
    const parsed = parseSkillMd(rawSkillMd);

    await db
      .update(skills)
      .set({
        name: parsed.metadata.name,
        category: parsed.metadata.category || null,
        description: parsed.metadata.description || null,
        systemPrompt: parsed.instructions || null,
        ...(model !== undefined ? { model: model || null } : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(skills.id, id), eq(skills.orgId, orgId)));

    const [updated] = await db
      .select()
      .from(skills)
      .where(and(eq(skills.id, id), eq(skills.orgId, orgId)));

    if (!updated) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    // Write raw content to filesystem
    try {
      await ensureSkillDir(user.id, id, updated);
      await writeSkillMdRaw(user.id, id, rawSkillMd);
    } catch (err) {
      console.error("Failed to write SKILL.md:", err);
    }

    return NextResponse.json(updated);
  }

  // Structured edit mode
  const structuredUpdate: Record<string, unknown> = {
    name: name.trim(),
    description: description || null,
    systemPrompt: systemPrompt?.trim() || null,
    updatedAt: new Date(),
  };
  if (category !== undefined) structuredUpdate.category = category || null;
  if (avatarId !== undefined) structuredUpdate.avatarId = avatarId || null;
  if (jobTitle !== undefined) structuredUpdate.jobTitle = jobTitle || null;
  if (model !== undefined) structuredUpdate.model = model || null;
  await db
    .update(skills)
    .set(structuredUpdate)
    .where(and(eq(skills.id, id), eq(skills.orgId, orgId)));

  const [updated] = await db
    .select()
    .from(skills)
    .where(and(eq(skills.id, id), eq(skills.orgId, orgId)));

  if (!updated) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Sync to filesystem
  try {
    await ensureSkillDir(user.id, id, updated);
    await writeSkillMd(
      user.id,
      id,
      {
        name: updated.name,
        description: updated.description ?? undefined,
      },
      systemPrompt?.trim() || ""
    );
  } catch (err) {
    console.error("Failed to sync SKILL.md:", err);
  }

  return NextResponse.json(updated);
}

async function ensureSkillDir(
  userId: string,
  skillId: string,
  skill: typeof skills.$inferSelect
) {
  if (!skill.dirPath) {
    await createSkillDirectory(userId, skillId);
    const dirPath = getSkillDir(userId, skillId);
    await db.update(skills).set({ dirPath }).where(eq(skills.id, skillId));
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const orgId = searchParams.get("orgId")?.trim();
  if (!orgId) {
    return NextResponse.json({ error: "orgId is required" }, { status: 400 });
  }

  const membership = await requireOrgMember(user.id, orgId);
  if (!hasAgentManagePermission(membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const [existing] = await db
    .select()
    .from(skills)
    .where(and(eq(skills.id, id), eq(skills.orgId, orgId)));

  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await db
    .delete(skills)
    .where(and(eq(skills.id, id), eq(skills.orgId, orgId)));

  // Delete filesystem directory
  try {
    await deleteSkillDirectory(user.id, id);
  } catch (err) {
    console.error("Failed to delete skill directory:", err);
  }

  return NextResponse.json({ success: true });
}
