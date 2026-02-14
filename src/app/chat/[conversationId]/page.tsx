import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/lib/db";
import { conversations, messages, skills } from "@/lib/db/schema";
import { eq, and, asc } from "drizzle-orm";
import { ChatInterface } from "@/components/chat/chat-interface";
import type { UIMessage } from "ai";

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ conversationId: string }>;
}) {
  const { conversationId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const [conversation] = await db
    .select()
    .from(conversations)
    .where(
      and(
        eq(conversations.id, conversationId),
        eq(conversations.userId, user.id)
      )
    );

  if (!conversation) notFound();

  const [skill] = await db
    .select()
    .from(skills)
    .where(eq(skills.id, conversation.skillId));

  if (!skill) notFound();

  const dbMessages = await db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, conversationId))
    .orderBy(asc(messages.createdAt));

  const initialMessages: UIMessage[] = dbMessages.map((msg) => ({
    id: msg.id,
    role: msg.role as "user" | "assistant",
    content: msg.content,
    parts: [{ type: "text" as const, text: msg.content }],
  }));

  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col">
      <div className="flex items-center gap-2 border-b px-4 py-2">
        <h2 className="text-sm font-medium">
          {conversation.title || "New Conversation"}
        </h2>
        <span className="text-xs text-muted-foreground">
          with {skill.name}
        </span>
      </div>
      <ChatInterface
        conversationId={conversationId}
        skillId={conversation.skillId}
        initialMessages={initialMessages}
      />
    </div>
  );
}
