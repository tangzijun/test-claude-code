import { db } from "@/lib/db";
import { skills, skillVersions } from "@/lib/db/schema";
import { eq, max } from "drizzle-orm";
import { readSkillMdRaw } from "./filesystem";

export async function saveSkillVersion(skillId: string, userId?: string): Promise<void> {
  const [skill] = await db
    .select()
    .from(skills)
    .where(eq(skills.id, skillId));

  if (!skill) return;

  // Try to read rawSkillMd from filesystem
  let rawSkillMd: string | null = null;
  if (skill.dirPath && skill.userId) {
    try {
      rawSkillMd = await readSkillMdRaw(skill.userId, skill.id);
    } catch {
      // File may not exist
    }
  }

  // Calculate next version number
  const [result] = await db
    .select({ maxVersion: max(skillVersions.version) })
    .from(skillVersions)
    .where(eq(skillVersions.skillId, skillId));

  const nextVersion = (result?.maxVersion ?? 0) + 1;

  await db.insert(skillVersions).values({
    skillId,
    version: nextVersion,
    name: skill.name,
    category: skill.category,
    description: skill.description,
    systemPrompt: skill.systemPrompt,
    rawSkillMd,
    createdBy: userId || null,
  });
}
