import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  sharedConversations,
  messages,
  chatAttachments,
} from "@/lib/db/schema";
import { eq, asc, inArray } from "drizzle-orm";

interface SnapshotMessage {
  role: string;
  content: string;
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;

  const [share] = await db
    .select()
    .from(sharedConversations)
    .where(eq(sharedConversations.shareToken, token));

  if (!share) {
    return NextResponse.json({ error: "Share not found" }, { status: 404 });
  }

  // Use snapshot messages if available, fallback to DB query for old shares
  const snapshot = share.snapshotMessages as SnapshotMessage[] | null;
  if (snapshot && snapshot.length > 0) {
    return NextResponse.json({
      title: share.title,
      skillName: share.skillName,
      model: share.model,
      messages: snapshot.map((msg, i) => ({
        id: String(i),
        role: msg.role,
        content: msg.content,
      })),
      attachments: {},
    });
  }

  // Legacy fallback: load from DB by selectedMessageIds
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

  const attachmentsByMessageId: Record<
    string,
    { id: string; fileName: string; mediaType: string; ossUrl: string }[]
  > = {};
  for (const att of allAttachments) {
    if (!att.messageId) continue;
    if (!attachmentsByMessageId[att.messageId]) {
      attachmentsByMessageId[att.messageId] = [];
    }
    attachmentsByMessageId[att.messageId].push({
      id: att.id,
      fileName: att.fileName,
      mediaType: att.mediaType,
      ossUrl: att.ossUrl,
    });
  }

  return NextResponse.json({
    title: share.title,
    skillName: share.skillName,
    model: share.model,
    messages: dbMessages.map((msg) => ({
      id: msg.id,
      role: msg.role,
      content: msg.content,
      createdAt: msg.createdAt,
    })),
    attachments: attachmentsByMessageId,
  });
}
