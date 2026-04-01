import { db } from "@/lib/db";
import { skills } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

type SkillAccessRecord = {
  userId: string | null;
};

export function isSkillAccessibleByUser(skill: SkillAccessRecord, userId: string) {
  return skill.userId === userId;
}

/**
 * Verify that a user has access to a skill.
 * Returns the skill if the user owns it.
 * Returns null otherwise.
 */
export async function verifySkillAccess(skillId: string, userId: string) {
  const [skill] = await db
    .select()
    .from(skills)
    .where(eq(skills.id, skillId));

  if (!skill) return null;

  // Personal skill: check ownership
  if (isSkillAccessibleByUser(skill, userId)) return skill;

  return null;
}
