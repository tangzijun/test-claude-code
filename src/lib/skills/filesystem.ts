import fs from "node:fs/promises";
import path from "node:path";
import { getSkillDir, getSkillMdPath, getDocumentsDir } from "./config";
import { parseSkillMd, serializeSkillMd, type SkillMetadata } from "./parser";

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB per file
const MAX_TOTAL_SIZE = 50 * 1024 * 1024; // 50MB per skill

export async function createSkillDirectory(
  userId: string,
  skillId: string
): Promise<void> {
  const docsDir = getDocumentsDir(userId, skillId);
  await fs.mkdir(docsDir, { recursive: true });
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

const TEXT_EXTENSIONS = new Set([
  ".txt",
  ".md",
  ".csv",
  ".json",
  ".yaml",
  ".yml",
  ".xml",
  ".html",
  ".htm",
  ".css",
  ".js",
  ".ts",
  ".py",
  ".rb",
  ".sh",
  ".sql",
  ".log",
  ".env",
  ".toml",
  ".ini",
  ".cfg",
]);

function isTextFile(fileName: string): boolean {
  const ext = path.extname(fileName).toLowerCase();
  return TEXT_EXTENSIONS.has(ext);
}

export async function saveDocument(
  userId: string,
  skillId: string,
  fileName: string,
  data: Buffer
): Promise<string> {
  if (data.length > MAX_FILE_SIZE) {
    throw new Error(
      `File too large: ${data.length} bytes (max ${MAX_FILE_SIZE})`
    );
  }

  const docsDir = getDocumentsDir(userId, skillId);
  await fs.mkdir(docsDir, { recursive: true });

  // Check total size
  const existing = await listDocumentFiles(userId, skillId);
  let totalSize = data.length;
  for (const f of existing) {
    const stat = await fs.stat(path.join(docsDir, f));
    totalSize += stat.size;
  }
  if (totalSize > MAX_TOTAL_SIZE) {
    throw new Error(
      `Total document size would exceed limit (max ${MAX_TOTAL_SIZE} bytes)`
    );
  }

  const filePath = path.join(docsDir, fileName);
  await fs.writeFile(filePath, data);
  return filePath;
}

export async function readDocumentContent(
  userId: string,
  skillId: string,
  fileName: string
): Promise<string | null> {
  if (!isTextFile(fileName)) return null;

  const filePath = path.join(getDocumentsDir(userId, skillId), fileName);
  try {
    return await fs.readFile(filePath, "utf-8");
  } catch {
    return null;
  }
}

export async function deleteDocument(
  userId: string,
  skillId: string,
  fileName: string
): Promise<void> {
  const filePath = path.join(getDocumentsDir(userId, skillId), fileName);
  await fs.unlink(filePath).catch(() => {});
}

export async function listDocumentFiles(
  userId: string,
  skillId: string
): Promise<string[]> {
  const docsDir = getDocumentsDir(userId, skillId);
  try {
    return await fs.readdir(docsDir);
  } catch {
    return [];
  }
}

export async function deleteSkillDirectory(
  userId: string,
  skillId: string
): Promise<void> {
  const dir = getSkillDir(userId, skillId);
  await fs.rm(dir, { recursive: true, force: true });
}

export { isTextFile };
