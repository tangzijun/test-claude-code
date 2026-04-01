import { describe, expect, it } from "bun:test";
import type { UIMessage } from "ai";
import { sanitizeUiMessages } from "@/lib/chat/message-sanitizer";

function userMessage(id: string, text: string): UIMessage {
  return {
    id,
    role: "user",
    parts: [{ type: "text", text }],
  } as UIMessage;
}

function assistantMessage(id: string, text: string): UIMessage {
  return {
    id,
    role: "assistant",
    parts: [{ type: "text", text }],
  } as UIMessage;
}

describe("sanitizeUiMessages", () => {
  it("removes empty user messages", () => {
    const sanitized = sanitizeUiMessages([
      userMessage("1", "   "),
      userMessage("2", "你好"),
    ]);

    expect(sanitized.map((m) => m.id)).toEqual(["2"]);
  });

  it("deduplicates consecutive user messages with identical text", () => {
    const sanitized = sanitizeUiMessages([
      assistantMessage("a1", "上一条回答"),
      userMessage("u1", "给他们排个序"),
      userMessage("u2", "给他们排个序"),
      userMessage("u3", "你好"),
      userMessage("u4", "你好"),
      userMessage("u5", "你好"),
    ]);

    expect(sanitized.map((m) => m.id)).toEqual(["a1", "u1", "u3"]);
  });

  it("keeps repeated user messages when they are separated by assistant replies", () => {
    const sanitized = sanitizeUiMessages([
      userMessage("u1", "你好"),
      assistantMessage("a1", "你好，有什么可以帮你"),
      userMessage("u2", "你好"),
    ]);

    expect(sanitized.map((m) => m.id)).toEqual(["u1", "a1", "u2"]);
  });
});
