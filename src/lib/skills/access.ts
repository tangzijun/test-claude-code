import { db } from "@/lib/db";
import { skills } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { verifyTeamMembership } from "@/lib/team-auth";

/**
 * Verify that a user has access to a skill.
 * Returns the skill if the user owns it or is a member of its team.
 * Returns null otherwise.
 */
export async function verifySkillAccess(skillId: string, userId: string) {
  const [skill] = await db
    .select()
    .from(skills)
    .where(eq(skills.id, skillId));

  if (!skill) return null;

  // Personal skill: check ownership
  if (skill.userId === userId) return skill;

  // Team skill: check membership
  if (skill.teamId) {
    const membership = await verifyTeamMembership(skill.teamId, userId);
    if (membership) return skill;
  }

  return null;
}
