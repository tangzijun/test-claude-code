import { describe, expect, it } from "bun:test";
import { buildInputSnapshot } from "@/lib/ai/input-snapshot";

describe("buildInputSnapshot", () => {
  it("preserves the final system prompt and model message payload", () => {
    const snapshot = buildInputSnapshot({
      systemPrompt: "current time\n\nsystem rules",
      model: "gpt-4o",
      modelMessages: [
        {
          role: "user",
          content: [
            { type: "text", text: "injected doc\n\noriginal question" },
          ],
        },
        {
          role: "assistant",
          content: [{ type: "text", text: "previous answer" }],
        },
      ],
    });

    expect(snapshot).toEqual({
      systemPrompt: "current time\n\nsystem rules",
      model: "gpt-4o",
      inputMessages: [
        {
          role: "user",
          content: [
            { type: "text", text: "injected doc\n\noriginal question" },
          ],
        },
        {
          role: "assistant",
          content: [{ type: "text", text: "previous answer" }],
        },
      ],
    });
  });

  it("normalizes undefined system prompts to an empty string", () => {
    const snapshot = buildInputSnapshot({
      systemPrompt: undefined,
      model: null,
      modelMessages: [{ role: "user", content: [{ type: "text", text: "hello" }] }],
    });

    expect(snapshot.systemPrompt).toBe("");
    expect(snapshot.model).toBeNull();
  });
});
