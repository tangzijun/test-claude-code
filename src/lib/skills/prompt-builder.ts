interface DocumentRef {
  fileName: string;
  textUrl: string | null;
}

export async function buildSystemPrompt(
  systemPrompt: string,
  documents: DocumentRef[]
): Promise<string> {
  if (!systemPrompt) return "";

  const docsWithContent: { fileName: string; content: string }[] = [];

  await Promise.all(
    documents.map(async (doc) => {
      if (!doc.textUrl) return;
      try {
        const content = await fetch(doc.textUrl).then((r) => r.text());
        if (content) {
          docsWithContent.push({ fileName: doc.fileName, content });
        }
      } catch (err) {
        console.error(`[prompt-builder] Failed to fetch ${doc.fileName}:`, err);
      }
    })
  );

  let prompt = systemPrompt;
  if (docsWithContent.length > 0) {
    prompt += "\n\n---\n以下是相关参考资料：\n";
    for (const doc of docsWithContent) {
      prompt += `\n### ${doc.fileName}\n${doc.content}\n`;
    }
  }

  return prompt;
}
