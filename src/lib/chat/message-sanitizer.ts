import type { UIMessage } from "ai";

function extractTextParts(message: UIMessage): string[] {
  return (
    message.parts?.flatMap((part) =>
      part.type === "text" ? [part.text] : []
    ) ?? []
  );
}

function normalizedUserText(message: UIMessage): string {
  return extractTextParts(message)
    .join("")
    .trim();
}

export function sanitizeUiMessages(messages: UIMessage[]): UIMessage[] {
  const sanitized: UIMessage[] = [];
  let previousUserText: string | null = null;

  for (const message of messages) {
    if (message.role !== "user") {
      sanitized.push(message);
      previousUserText = null;
      continue;
    }

    const text = normalizedUserText(message);
    if (!text) {
      continue;
    }

    if (previousUserText === text) {
      continue;
    }

    sanitized.push(message);
    previousUserText = text;
  }

  return sanitized;
}
