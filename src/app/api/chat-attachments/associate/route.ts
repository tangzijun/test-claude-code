import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { chatAttachments, conversations } from "@/lib/db/schema";
import { eq, and, inArray } from "drizzle-orm";

export async function POST(req: Request) {
  try {
    const user = await getUser();
    if (!user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { conversationId, attachmentIds } = (await req.json()) as {
      conversationId: string;
      attachmentIds: string[];
    };

    if (!conversationId || !attachmentIds?.length) {
      return Response.json({ error: "Missing params" }, { status: 400 });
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
      return Response.json({ error: "Conversation not found" }, { status: 404 });
    }

    // Associate pending attachments with this conversation
    await db
      .update(chatAttachments)
      .set({ conversationId })
      .where(inArray(chatAttachments.id, attachmentIds));

    return Response.json({ ok: true });
  } catch (err) {
    console.error("[chat-attachments/associate] error:", err);
    return Response.json({ error: "Internal server error" }, { status: 500 });
  }
}
