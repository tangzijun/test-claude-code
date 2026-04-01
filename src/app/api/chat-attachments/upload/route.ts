import { createHash } from "node:crypto";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { conversations, chatAttachments } from "@/lib/db/schema";
import { eq, and, isNotNull } from "drizzle-orm";
import { extractText } from "@/lib/chat/document-extractor";
import { uploadToOSS, uploadTextToOSS } from "@/lib/oss";

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "text/plain",
  "text/markdown",
  "text/x-markdown",
  "application/json",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-excel",
  "application/msword",
  "audio/wav",
  "audio/x-wav",
  "audio/mp4",
  "audio/aac",
  "audio/mpeg",
  "audio/ogg",
  "audio/opus",
]);

const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20MB

export async function POST(req: Request) {
  try {
    const user = await getUser();
    if (!user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Metadata arrives as query params; file body is raw binary (application/octet-stream)
    const { searchParams } = new URL(req.url);
    const fileName = searchParams.get("fileName") ?? "";
    const rawFileType = searchParams.get("fileType") ?? "";
    const fileType = rawFileType.split(";")[0]?.trim().toLowerCase() ?? "";
    const conversationId = searchParams.get("conversationId") ?? null;

    console.log(`[chat-attachments/upload] incoming request fileName="${fileName}" fileType="${rawFileType}" normalizedFileType="${fileType}" conversationId=${conversationId ?? "null"}`);

    if (!fileName || !fileType) {
      console.log(`[chat-attachments/upload] REJECTED: missing fileName or fileType`);
      return Response.json({ error: "Missing fileName or fileType" }, { status: 400 });
    }

    if (!ALLOWED_TYPES.has(fileType)) {
      console.log(`[chat-attachments/upload] REJECTED: unsupported fileType="${fileType}" for fileName="${fileName}"`);
      return Response.json({ error: "Unsupported file type" }, { status: 400 });
    }

    const rawBody = await req.arrayBuffer();
    const buffer = Buffer.from(rawBody);

    if (!buffer.length) {
      return Response.json({ error: "Missing file body" }, { status: 400 });
    }

    if (buffer.length > MAX_FILE_SIZE) {
      return Response.json(
        { error: "File size exceeds 20MB limit" },
        { status: 400 }
      );
    }

    // Verify conversation ownership if conversationId provided
    if (conversationId) {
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
        return Response.json(
          { error: "Conversation not found" },
          { status: 404 }
        );
      }
    }

    const fileId = crypto.randomUUID();
    const safeFileName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");

    console.log(`[chat-attachments/upload] START fileName="${fileName}" fileType="${fileType}" size=${buffer.length} conversationId=${conversationId ?? "null"}`);

    // Calculate MD5 hash for deduplication
    const md5 = createHash("md5").update(buffer).digest("hex");
    console.log(`[chat-attachments/upload] MD5=${md5}`);

    // Upload original file to OSS
    const folder = conversationId ?? "pending";
    const ossKey = `chat-attachments/${user.id}/${folder}/${fileId}-${safeFileName}`;
    console.log(`[chat-attachments/upload] uploading original to OSS key="${ossKey}"`);
    const ossUrl = await uploadToOSS(ossKey, buffer, fileType);
    console.log(`[chat-attachments/upload] OSS upload done ossUrl="${ossUrl}"`);

    // Check if we already have extracted text for a file with the same MD5
    let textUrl: string | null = null;
    let textCharCount: number | null = null;
    const [existing] = await db
      .select({ textUrl: chatAttachments.textUrl, textCharCount: chatAttachments.textCharCount })
      .from(chatAttachments)
      .where(and(eq(chatAttachments.md5, md5), isNotNull(chatAttachments.textUrl)))
      .limit(1);

    if (existing?.textUrl) {
      // Reuse previously extracted text
      textUrl = existing.textUrl;
      textCharCount = existing.textCharCount;
      console.log(`[chat-attachments/upload] MD5 hit: ${md5}, reusing textUrl="${textUrl}" charCount=${textCharCount}`);
    } else {
      // Extract text from file
      console.log(`[chat-attachments/upload] MD5 miss: ${md5}, starting extractText for "${fileName}" (type=${fileType})`);
      try {
        const extractStart = Date.now();
        const text = await extractText(fileName, fileType, buffer, ossUrl);
        const extractMs = Date.now() - extractStart;
        console.log(`[chat-attachments/upload] extractText done in ${extractMs}ms, result=${text === null ? "null" : `${text.length} chars`}`);
        if (text) {
          textCharCount = text.length;
          const txtKey = `chat-attachments/${user.id}/${folder}/${fileId}.txt`;
          console.log(`[chat-attachments/upload] uploading extracted text to OSS key="${txtKey}" (${textCharCount} chars)`);
          textUrl = await uploadTextToOSS(txtKey, text);
          console.log(`[chat-attachments/upload] text upload done textUrl="${textUrl}"`);
        } else {
          console.log(`[chat-attachments/upload] extractText returned null, skipping text upload`);
        }
      } catch (err) {
        console.error("[chat-attachments/upload] extractText error:", err);
        // Continue without extracted text — file is still saved to OSS
      }
    }

    // Save to database
    const attachmentId = crypto.randomUUID();
    console.log(`[chat-attachments/upload] saving to DB id=${attachmentId} textUrl=${textUrl ?? "null"} textCharCount=${textCharCount ?? "null"}`);
    await db.insert(chatAttachments).values({
      id: attachmentId,
      conversationId,
      fileName,
      mediaType: fileType,
      md5,
      ossUrl,
      textUrl,
      textCharCount,
    });

    console.log(`[chat-attachments/upload] DONE id=${attachmentId} fileName="${fileName}"`);
    return Response.json({
      id: attachmentId,
      fileName,
      mediaType: fileType,
      ossUrl,
      textUrl,
    });
  } catch (err) {
    console.error("[chat-attachments/upload] error:", err);
    return Response.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
