import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/lib/db";
import { skills } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import {
  createSkillDirectory,
  writeSkillMd,
  writeSkillMdRaw,
  readSkillMdRaw,
  deleteSkillDirectory,
} from "@/lib/skills/filesystem";
import { getSkillDir } from "@/lib/skills/config";
import { parseSkillMd } from "@/lib/skills/parser";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [skill] = await db
    .select()
    .from(skills)
    .where(and(eq(skills.id, id), eq(skills.userId, user.id)));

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
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const { name, description, systemPrompt, model, temperature, rawSkillMd } =
    body;

  // If rawSkillMd is provided, use raw edit mode
  if (rawSkillMd !== undefined) {
    const parsed = parseSkillMd(rawSkillMd);

    const [updated] = await db
      .update(skills)
      .set({
        name: parsed.metadata.name,
        description: parsed.metadata.description || null,
        systemPrompt: parsed.instructions || null,
        model: parsed.metadata.model || "anthropic/claude-sonnet-4-5",
        temperature: parsed.metadata.temperature ?? 0.7,
        updatedAt: new Date(),
      })
      .where(and(eq(skills.id, id), eq(skills.userId, user.id)))
      .returning();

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
  const [updated] = await db
    .update(skills)
    .set({
      name: name.trim(),
      description: description || null,
      systemPrompt: systemPrompt?.trim() || null,
      model,
      temperature,
      updatedAt: new Date(),
    })
    .where(and(eq(skills.id, id), eq(skills.userId, user.id)))
    .returning();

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
        model: updated.model,
        temperature: updated.temperature,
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
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [deleted] = await db
    .delete(skills)
    .where(and(eq(skills.id, id), eq(skills.userId, user.id)))
    .returning();

  if (!deleted) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Delete filesystem directory
  try {
    await deleteSkillDirectory(user.id, id);
  } catch (err) {
    console.error("Failed to delete skill directory:", err);
  }

  return NextResponse.json({ success: true });
}
