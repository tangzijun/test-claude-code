import { notFound } from "next/navigation";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { conversations, messages, skills, chatAttachments } from "@/lib/db/schema";
import { eq, and, asc } from "drizzle-orm";
import { ConversationView } from "@/components/chat/conversation-view";
import type { UIMessage } from "ai";
import type { MessageAttachment } from "@/components/chat/message-bubble";

export default async function ConversationPage({
  params,
  searchParams,
}: {
  params: Promise<{ conversationId: string }>;
  searchParams: Promise<{ model?: string }>;
}) {
  const { conversationId } = await params;
  const { model: modelOverride } = await searchParams;
  const user = await getUser();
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

  // Load skill for display
  const skill = conversation.skillId
    ? await db
        .select()
        .from(skills)
        .where(eq(skills.id, conversation.skillId))
        .then((rows) => rows[0] ?? null)
    : null;

  const dbMessages = await db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, conversationId))
    .orderBy(asc(messages.createdAt));

  // Load all attachments for this conversation
  const allAttachments = await db
    .select()
    .from(chatAttachments)
    .where(eq(chatAttachments.conversationId, conversationId));

  // Group attachments by messageId
  const attachmentsByMessageId = new Map<string, MessageAttachment[]>();
  for (const att of allAttachments) {
    if (!att.messageId) continue;
    const list = attachmentsByMessageId.get(att.messageId) ?? [];
    list.push({
      id: att.id,
      fileName: att.fileName,
      mediaType: att.mediaType,
      ossUrl: att.ossUrl,
    });
    attachmentsByMessageId.set(att.messageId, list);
  }

  const initialMessages: UIMessage[] = dbMessages.map((msg) => ({
    id: msg.id,
    role: msg.role as "user" | "assistant",
    content: msg.content,
    parts: [{ type: "text" as const, text: msg.content }],
  }));

  // Serialize attachments map for client-side use
  const attachmentsMap: Record<string, MessageAttachment[]> = {};
  for (const [msgId, atts] of attachmentsByMessageId) {
    attachmentsMap[msgId] = atts;
  }

  return (
    <ConversationView
      conversationId={conversationId}
      conversation={{
        title: conversation.title,
        skillId: conversation.skillId,
        model: conversation.model,
      }}
      skill={skill ? { name: skill.name } : null}
      user={{
        id: user.id,
        name: user.name,
        image: user.image,
        phoneNumber: user.phoneNumber,
      }}
      initialMessages={initialMessages}
      attachmentsMap={attachmentsMap}
      modelOverride={modelOverride}
    />
  );
}
