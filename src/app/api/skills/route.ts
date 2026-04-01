import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { skills } from "@/lib/db/schema";
import { hasAgentManagePermission, requireOrgMember } from "@/lib/org-member";
import { eq } from "drizzle-orm";
import {
  createSkillDirectory,
  writeSkillMd,
  writeSkillMdRaw,
} from "@/lib/skills/filesystem";
import { getSkillDir } from "@/lib/skills/config";
import { parseSkillMd } from "@/lib/skills/parser";

export async function POST(req: Request) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const orgId = body.orgId?.trim();
  const { rawSkillMd } = body;

  if (!orgId) {
    return NextResponse.json(
      { error: "orgId is required" },
      { status: 400 }
    );
  }

  const membership = await requireOrgMember(user.id, orgId);
  if (!hasAgentManagePermission(membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let skillName: string;
  let skillDescription: string | null;
  let skillSystemPrompt: string;
  let skillCategory: string | null;

  if (rawSkillMd !== undefined) {
    const parsed = parseSkillMd(rawSkillMd);
    skillName = parsed.metadata.name;
    skillDescription = parsed.metadata.description || null;
    skillSystemPrompt = parsed.instructions;
    skillCategory = parsed.metadata.category || null;
  } else {
    const { name, description, systemPrompt, category } = body;
    skillName = name?.trim();
    skillDescription = description || null;
    skillSystemPrompt = systemPrompt?.trim();
    skillCategory = category || null;
  }

  const skillAvatarId = body.avatarId || undefined;
  const skillJobTitle = body.jobTitle || undefined;
  const skillModel = body.model || undefined;

  if (!skillName) {
    return NextResponse.json(
      { error: "Name is required" },
      { status: 400 }
    );
  }

  const skillId = crypto.randomUUID();
  await db.insert(skills).values({
    id: skillId,
    userId: user.id,
    orgId,
    name: skillName,
    category: skillCategory,
    description: skillDescription,
    systemPrompt: skillSystemPrompt || null,
    model: skillModel,
    avatarId: skillAvatarId,
    jobTitle: skillJobTitle,
  });
  const [skill] = await db
    .select()
    .from(skills)
    .where(eq(skills.id, skillId));

  // Write to filesystem
  try {
    await createSkillDirectory(user.id, skill.id);
    if (rawSkillMd !== undefined) {
      await writeSkillMdRaw(user.id, skill.id, rawSkillMd);
    } else {
      await writeSkillMd(user.id, skill.id, {
        name: skill.name,
        description: skill.description ?? undefined,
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
