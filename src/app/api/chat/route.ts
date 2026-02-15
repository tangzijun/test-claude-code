import { streamText, type UIMessage, convertToModelMessages } from "ai";
import { gateway } from "@ai-sdk/gateway";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/lib/db";
import {
  skills,
  skillDocuments,
  conversations,
  messages,
} from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { buildSystemPrompt } from "@/lib/skills/prompt-builder";

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const {
    messages: uiMessages,
    skillId,
    conversationId,
    modelOverride,
  }: {
    messages: UIMessage[];
    skillId?: string;
    conversationId: string;
    modelOverride?: string;
  } = await req.json();

  // Verify conversation ownership
  const [conversation] = await db
    .select()
    .from(conversations)
    .where(
      and(
        eq(conversations.id, conversationId),
        eq(conversations.userId, user.id)
      )
    );

  if (!conversation) {
    return new Response("Conversation not found", { status: 404 });
  }

  // Look up skill if provided
  let skill: typeof skills.$inferSelect | undefined;
  if (skillId) {
    const [found] = await db
      .select()
      .from(skills)
      .where(and(eq(skills.id, skillId), eq(skills.userId, user.id)));
    if (!found) return new Response("Skill not found", { status: 404 });
    skill = found;
  }

  // Build system prompt using progressive loading
  let systemPrompt = "";
  if (skill) {
    if (skill.dirPath) {
      // Level 2+3: Read from filesystem
      const docs = await db
        .select({
          fileName: skillDocuments.fileName,
          filePath: skillDocuments.filePath,
        })
        .from(skillDocuments)
        .where(eq(skillDocuments.skillId, skill.id));

      systemPrompt = await buildSystemPrompt(user.id, skill.id, docs);
    } else {
      // Legacy fallback: read from DB
      const docs = await db
        .select({
          fileName: skillDocuments.fileName,
          content: skillDocuments.content,
        })
        .from(skillDocuments)
        .where(eq(skillDocuments.skillId, skill.id));

      systemPrompt = skill.systemPrompt || "";
      const docsWithContent = docs.filter((d) => d.content);
      if (docsWithContent.length > 0) {
        systemPrompt += "\n\n---\n以下是相关参考资料：\n";
        for (const doc of docsWithContent) {
          systemPrompt += `\n### ${doc.fileName}\n${doc.content}\n`;
        }
      }
    }
  }

  // Save user message (last message in the array)
  const lastMessage = uiMessages[uiMessages.length - 1];
  if (lastMessage?.role === "user") {
    const textContent =
      lastMessage.parts
        ?.filter((p): p is { type: "text"; text: string } => p.type === "text")
        .map((p) => p.text)
        .join("") || "";

    await db.insert(messages).values({
      conversationId,
      role: "user",
      content: textContent,
    });

    // Auto-generate title from first user message
    if (!conversation.title) {
      const title = textContent.slice(0, 100) || "New conversation";
      await db
        .update(conversations)
        .set({ title, updatedAt: new Date() })
        .where(eq(conversations.id, conversationId));
    }
  }

  const result = streamText({
    model: gateway(modelOverride ?? skill?.model ?? "anthropic/claude-sonnet-4-5"),
    system: systemPrompt || undefined,
    messages: await convertToModelMessages(uiMessages),
    temperature: skill?.temperature ?? 0.7,
    onFinish: async ({ text }) => {
      await db.insert(messages).values({
        conversationId,
        role: "assistant",
        content: text,
      });
      await db
        .update(conversations)
        .set({ updatedAt: new Date() })
        .where(eq(conversations.id, conversationId));
    },
  });

  return result.toUIMessageStreamResponse();
}
