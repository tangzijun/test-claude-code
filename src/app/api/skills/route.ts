import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/lib/db";
import { skills } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import {
  createSkillDirectory,
  writeSkillMd,
  writeSkillMdRaw,
} from "@/lib/skills/filesystem";
import { getSkillDir } from "@/lib/skills/config";
import { parseSkillMd } from "@/lib/skills/parser";

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const { rawSkillMd } = body;

  let skillName: string;
  let skillDescription: string | null;
  let skillSystemPrompt: string;
  let skillModel: string;
  let skillTemperature: number;

  if (rawSkillMd !== undefined) {
    const parsed = parseSkillMd(rawSkillMd);
    skillName = parsed.metadata.name;
    skillDescription = parsed.metadata.description || null;
    skillSystemPrompt = parsed.instructions;
    skillModel = parsed.metadata.model || "anthropic/claude-sonnet-4-5";
    skillTemperature = parsed.metadata.temperature ?? 0.7;
  } else {
    const { name, description, systemPrompt, model, temperature } = body;
    skillName = name?.trim();
    skillDescription = description || null;
    skillSystemPrompt = systemPrompt?.trim();
    skillModel = model || "anthropic/claude-sonnet-4-5";
    skillTemperature = temperature ?? 0.7;
  }

  if (!skillName) {
    return NextResponse.json(
      { error: "Name is required" },
      { status: 400 }
    );
  }

  const [skill] = await db
    .insert(skills)
    .values({
      userId: user.id,
      name: skillName,
      description: skillDescription,
      systemPrompt: skillSystemPrompt || null,
      model: skillModel,
      temperature: skillTemperature,
    })
    .returning();

  // Write to filesystem
  try {
    await createSkillDirectory(user.id, skill.id);
    if (rawSkillMd !== undefined) {
      await writeSkillMdRaw(user.id, skill.id, rawSkillMd);
    } else {
      await writeSkillMd(user.id, skill.id, {
        name: skill.name,
        description: skill.description ?? undefined,
        model: skill.model,
        temperature: skill.temperature,
      }, skillSystemPrompt);
    }

    // Update dirPath in DB
    const dirPath = getSkillDir(user.id, skill.id);
    await db
      .update(skills)
      .set({ dirPath })
      .where(eq(skills.id, skill.id));
    skill.dirPath = dirPath;
  } catch (err) {
    console.error("Failed to write skill to filesystem:", err);
  }

  return NextResponse.json(skill);
}
