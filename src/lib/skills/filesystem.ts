import fs from "node:fs/promises";
import { getSkillDir, getSkillMdPath } from "./config";
import { parseSkillMd, serializeSkillMd, type SkillMetadata } from "./parser";

export async function createSkillDirectory(
  userId: string,
  skillId: string
): Promise<void> {
  const dir = getSkillDir(userId, skillId);
  await fs.mkdir(dir, { recursive: true });
}

export async function writeSkillMd(
  userId: string,
  skillId: string,
  metadata: SkillMetadata,
  instructions: string
): Promise<void> {
  const content = serializeSkillMd(metadata, instructions);
  const filePath = getSkillMdPath(userId, skillId);
  await fs.writeFile(filePath, content, "utf-8");
}

export async function readSkillMd(userId: string, skillId: string) {
  const filePath = getSkillMdPath(userId, skillId);
  const content = await fs.readFile(filePath, "utf-8");
  return parseSkillMd(content);
}

export async function readSkillMdRaw(
  userId: string,
  skillId: string
): Promise<string> {
  const filePath = getSkillMdPath(userId, skillId);
  return fs.readFile(filePath, "utf-8");
}

export async function writeSkillMdRaw(
  userId: string,
  skillId: string,
  content: string
): Promise<void> {
  const filePath = getSkillMdPath(userId, skillId);
  await fs.writeFile(filePath, content, "utf-8");
}

export async function deleteSkillDirectory(
  userId: string,
  skillId: string
): Promise<void> {
  const dir = getSkillDir(userId, skillId);
  await fs.rm(dir, { recursive: true, force: true });
}
