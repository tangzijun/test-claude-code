import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import {
  conversations,
  skills,
  sharedConversations,
} from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { randomBytes } from "crypto";
import { MODELS } from "@/lib/ai/models";

interface SnapshotMessage {
  role: string;
  content: string;
}

export async function POST(request: Request) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const { conversationId, messages: clientMessages } = body as {
    conversationId: string;
    messages?: SnapshotMessage[];
  };

  if (
    !conversationId ||
    !Array.isArray(clientMessages) ||
    clientMessages.length === 0
  ) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  // Verify conversation belongs to user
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
    return NextResponse.json(
      { error: "Conversation not found" },
      { status: 404 }
    );
  }

  // Snapshot skill name
  let skillName: string | null = null;
  if (conversation.skillId) {
    const [skill] = await db
      .select({ name: skills.name })
      .from(skills)
      .where(eq(skills.id, conversation.skillId));
    skillName = skill?.name ?? null;
  }

  // Snapshot model label
  const modelLabel =
    MODELS.find((m) => m.value === conversation.model)?.label ??
    conversation.model ??
    null;

  const shareToken = randomBytes(16).toString("hex");

  // Snapshot messages directly from client
  const snapshotMessages = clientMessages.map((m) => ({
    role: m.role,
    content: m.content,
  }));

  await db.insert(sharedConversations).values({
    conversationId,
    userId: user.id,
    selectedMessageIds: [],
    snapshotMessages,
    shareToken,
    title: conversation.title,
    skillName,
    model: modelLabel,
  });

  const baseUrl =
    process.env.NEXT_PUBLIC_BETTER_AUTH_URL || "http://localhost:3008";
  const shareUrl = `${baseUrl}/share/${shareToken}`;

  return NextResponse.json({ shareToken, shareUrl });
}
