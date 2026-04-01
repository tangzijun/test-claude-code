import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import {
  sharedConversations,
  messages,
  chatAttachments,
} from "@/lib/db/schema";
import { eq, asc, inArray } from "drizzle-orm";
import { SharedChatView } from "@/components/chat/shared-chat-view";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  const { token } = await params;
  const [share] = await db
    .select({ title: sharedConversations.title })
    .from(sharedConversations)
    .where(eq(sharedConversations.shareToken, token));
  return { title: share?.title || "分享的对话" };
}

export default async function SharePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  const [share] = await db
    .select()
    .from(sharedConversations)
    .where(eq(sharedConversations.shareToken, token));

  if (!share) notFound();

  // Use snapshot messages if available, fallback to DB query for old shares
  const snapshot = share.snapshotMessages as { role: string; content: string }[] | null;

  let sharedMessages: { id: string; role: "user" | "assistant"; content: string }[];
  let attachmentsMap: Record<
    string,
    { id: string; fileName: string; mediaType: string; ossUrl: string }[]
  > = {};

  if (snapshot && snapshot.length > 0) {
    sharedMessages = snapshot.map((msg, i) => ({
      id: String(i),
      role: msg.role as "user" | "assistant",
      content: msg.content,
    }));
  } else {
    const selectedIds = share.selectedMessageIds as string[];

    const dbMessages = await db
      .select()
      .from(messages)
      .where(inArray(messages.id, selectedIds))
      .orderBy(asc(messages.createdAt));

    const allAttachments = await db
      .select()
      .from(chatAttachments)
      .where(inArray(chatAttachments.messageId, selectedIds));

    for (const att of allAttachments) {
      if (!att.messageId) continue;
      if (!attachmentsMap[att.messageId]) {
        attachmentsMap[att.messageId] = [];
      }
      attachmentsMap[att.messageId].push({
        id: att.id,
        fileName: att.fileName,
        mediaType: att.mediaType,
        ossUrl: att.ossUrl,
      });
    }

    sharedMessages = dbMessages.map((msg) => ({
      id: msg.id,
      role: msg.role as "user" | "assistant",
      content: msg.content,
    }));
  }

  return (
    <SharedChatView
      title={share.title}
      skillName={share.skillName}
      model={share.model}
      messages={sharedMessages}
      attachments={attachmentsMap}
    />
  );
}
