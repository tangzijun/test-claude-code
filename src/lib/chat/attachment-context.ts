interface AttachmentContextBlockParams {
  fileName: string;
  ossUrl: string;
  extractedText: string;
}

export interface TextUIPart {
  type: "text";
  text: string;
}

export function buildAttachmentContextBlock({
  fileName,
  ossUrl,
  extractedText,
}: AttachmentContextBlockParams): string | null {
  const text = extractedText.trim();
  if (!text) {
    return null;
  }

  return `[文件: ${fileName}]\n[原始文件URL: ${ossUrl}]\n${text}`;
}

export function mergeAttachmentBlocksIntoParts(
  attachmentBlocks: string[],
  existingParts?: TextUIPart[]
): TextUIPart[] {
  const attachmentParts = attachmentBlocks.map((text) => ({
    type: "text" as const,
    text,
  }));

  const normalizedExistingParts = (existingParts ?? []).filter(
    (part) => part.text.trim().length > 0
  );

  return [...attachmentParts, ...normalizedExistingParts];
}
