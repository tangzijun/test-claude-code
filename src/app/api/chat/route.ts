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

function buildSystemPrompt(
  systemPrompt: string,
  documents: { fileName: string; content: string | null }[]
) {
  let prompt = systemPrompt;
  const docsWithContent = documents.filter((d) => d.content);
  if (docsWithContent.length > 0) {
    prompt += "\n\n---\n以下是相关参考资料：\n";
    for (const doc of docsWithContent) {
      prompt += `\n### ${doc.fileName}\n${doc.content}\n`;
    }
  }
  return prompt;
}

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
  }: {
    messages: UIMessage[];
    skillId: string;
    conversationId: string;
  } = await req.json();

  // Verify skill ownership
  const [skill] = await db
    .select()
    .from(skills)
    .where(and(eq(skills.id, skillId), eq(skills.userId, user.id)));

  if (!skill) {
    return new Response("Skill not found", { status: 404 });
  }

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

  // Get skill documents
  const docs = await db
    .select({ fileName: skillDocuments.fileName, content: skillDocuments.content })
    .from(skillDocuments)
    .where(eq(skillDocuments.skillId, skillId));

  const systemPrompt = buildSystemPrompt(skill.systemPrompt, docs);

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
    model: gateway(skill.model),
    system: systemPrompt,
    messages: await convertToModelMessages(uiMessages),
    temperature: skill.temperature,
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
