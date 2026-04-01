import { notFound } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import type { UIMessage } from "ai";
import { getUser } from "@/lib/auth-server";
import { ConversationView } from "@/components/chat/conversation-view";
import type { MessageAttachment } from "@/components/chat/message-bubble";
import { db } from "@/lib/db";
import {
  chatAttachments,
  conversations,
  messages,
  skills,
} from "@/lib/db/schema";

export default async function OrgConversationPage({
  params,
  searchParams,
}: {
  params: Promise<{ orgId: string; conversationId: string }>;
  searchParams: Promise<{ model?: string }>;
}) {
  const { orgId, conversationId } = await params;
  const { model: modelOverride } = await searchParams;
  const user = await getUser();
  if (!user) {
    return null;
  }

  const [conversation] = await db
    .select()
    .from(conversations)
    .where(
      and(
        eq(conversations.id, conversationId),
        eq(conversations.userId, user.id),
        eq(conversations.orgId, orgId)
      )
    );

  if (!conversation) {
    notFound();
  }

  const resolvedAgentId = conversation.agentId;
  const skill = resolvedAgentId
    ? await db
        .select({
          id: skills.id,
          name: skills.name,
          avatarId: skills.avatarId,
          jobTitle: skills.jobTitle,
        })
        .from(skills)
        .where(eq(skills.id, resolvedAgentId))
        .then((rows) => rows[0] ?? null)
    : null;

  const dbMessages = await db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, conversationId))
    .orderBy(asc(messages.createdAt));

  const allAttachments = await db
    .select()
    .from(chatAttachments)
    .where(eq(chatAttachments.conversationId, conversationId));

  const attachmentsByMessageId = new Map<string, MessageAttachment[]>();
  for (const attachment of allAttachments) {
    if (!attachment.messageId) {
      continue;
    }

    const list = attachmentsByMessageId.get(attachment.messageId) ?? [];
    list.push({
      id: attachment.id,
      fileName: attachment.fileName,
      mediaType: attachment.mediaType,
      ossUrl: attachment.ossUrl,
    });
    attachmentsByMessageId.set(attachment.messageId, list);
  }

  const initialMessages: UIMessage[] = dbMessages.map((message) => ({
    id: message.id,
    role: message.role as "user" | "assistant",
    content: message.content,
    parts: [{ type: "text" as const, text: message.content }],
  }));

  const attachmentsMap: Record<string, MessageAttachment[]> = {};
  for (const [messageId, attachments] of attachmentsByMessageId) {
    attachmentsMap[messageId] = attachments;
  }

  return (
    <ConversationView
      conversationId={conversationId}
      conversation={{
        title: conversation.title,
        skillId: resolvedAgentId,
        model: conversation.model,
        orgId,
        agentId: resolvedAgentId,
      }}
      skill={skill}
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
