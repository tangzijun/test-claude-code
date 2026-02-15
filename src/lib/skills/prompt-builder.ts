import { readSkillMd, readDocumentContent } from "./filesystem";

interface DocumentRef {
  fileName: string;
  filePath: string | null;
}

export async function buildSystemPrompt(
  userId: string,
  skillId: string,
  documents: DocumentRef[]
): Promise<string> {
  // Level 2: Read SKILL.md instructions
  let instructions: string;
  try {
    const parsed = await readSkillMd(userId, skillId);
    instructions = parsed.instructions;
  } catch {
    return "";
  }

  if (!instructions) return "";

  // Level 3: Read document contents on demand
  const docsWithContent: { fileName: string; content: string }[] = [];
  for (const doc of documents) {
    const content = await readDocumentContent(userId, skillId, doc.fileName);
    if (content) {
      docsWithContent.push({ fileName: doc.fileName, content });
    }
  }

  let prompt = instructions;
  if (docsWithContent.length > 0) {
    prompt += "\n\n---\n以下是相关参考资料：\n";
    for (const doc of docsWithContent) {
      prompt += `\n### ${doc.fileName}\n${doc.content}\n`;
    }
  }

  return prompt;
}
