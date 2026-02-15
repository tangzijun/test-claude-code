import path from "node:path";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const SKILLS_DATA_DIR =
  process.env.SKILLS_DATA_DIR || path.resolve(process.cwd(), "data/skills");

function validateUUID(value: string, label: string): void {
  if (!UUID_REGEX.test(value)) {
    throw new Error(`Invalid ${label}: must be a UUID`);
  }
}

export function getSkillDir(userId: string, skillId: string): string {
  validateUUID(userId, "userId");
  validateUUID(skillId, "skillId");
  return path.join(SKILLS_DATA_DIR, userId, skillId);
}

export function getSkillMdPath(userId: string, skillId: string): string {
  return path.join(getSkillDir(userId, skillId), "SKILL.md");
}

export function getDocumentsDir(userId: string, skillId: string): string {
  return path.join(getSkillDir(userId, skillId), "documents");
}
