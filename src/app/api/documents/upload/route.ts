import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { skillDocuments, skills } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { verifyTeamMembership } from "@/lib/team-auth";
import { uploadToOSS, uploadTextToOSS } from "@/lib/oss";
import { extractText } from "@/lib/chat/document-extractor";
import { ALLOWED_DOC_TYPES } from "@/lib/skills/upload-document";

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

const ALLOWED_EXTENSIONS = new Set([
  "pdf", "doc", "docx", "ppt", "pptx", "xls", "xlsx", "txt", "md", "json",
]);

export async function POST(req: Request) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Metadata arrives as query params; file body is raw binary (application/octet-stream)
  const { searchParams } = new URL(req.url);
  const fileName = searchParams.get("fileName") ?? "";
  const fileType = searchParams.get("fileType") ?? "";
  const skillId = searchParams.get("skillId") ?? ""; // optional

  console.log(`[documents/upload] incoming request fileName="${fileName}" fileType="${fileType}" skillId=${skillId || "null"}`);

  if (!fileName || !fileType) {
    console.log(`[documents/upload] REJECTED: missing fileName or fileType`);
    return NextResponse.json(
      { error: "Missing fileName or fileType" },
      { status: 400 }
    );
  }

  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  if (!ALLOWED_DOC_TYPES.has(fileType) && !ALLOWED_EXTENSIONS.has(ext)) {
    console.log(`[documents/upload] REJECTED: unsupported fileType="${fileType}" ext="${ext}" for fileName="${fileName}"`);
    return NextResponse.json(
      { error: "不支持的文件格式" },
      { status: 400 }
    );
  }

  const rawBody = await req.arrayBuffer();
  const buffer = Buffer.from(rawBody);

  if (!buffer.length) {
    return NextResponse.json({ error: "Missing file body" }, { status: 400 });
  }

  if (buffer.length > MAX_FILE_SIZE) {
    return NextResponse.json({ error: "File too large (max 10MB)" }, { status: 400 });
  }

  // Verify skill access only when skillId is provided
  if (skillId) {
    const [skill] = await db
      .select()
      .from(skills)
      .where(eq(skills.id, skillId));

    if (!skill) {
      return NextResponse.json({ error: "Skill not found" }, { status: 404 });
    }

    if (skill.teamId) {
      const membership = await verifyTeamMembership(skill.teamId, user.id);
      if (!membership) {
        return NextResponse.json({ error: "Skill not found" }, { status: 404 });
      }
    } else if (skill.userId !== user.id) {
      return NextResponse.json({ error: "Skill not found" }, { status: 404 });
    }
  }

  const fileId = crypto.randomUUID();
  const fileExt = ext || "bin";
  const folder = skillId
    ? `skill-docs/${user.id}/${skillId}`
    : `skill-docs/${user.id}/pending`;

  console.log(`[documents/upload] START fileName="${fileName}" fileType="${fileType}" ext="${ext}" size=${buffer.length} skillId=${skillId || "null"}`);

  // Upload original file to OSS
  const ossKey = `${folder}/${fileId}.${fileExt}`;
  console.log(`[documents/upload] uploading original to OSS key="${ossKey}"`);
  let fileUrl: string;
  try {
    fileUrl = await uploadToOSS(ossKey, buffer, fileType);
    console.log(`[documents/upload] OSS upload done fileUrl="${fileUrl}"`);
  } catch (err) {
    console.error(`[documents/upload] OSS upload FAILED:`, err);
    const message = err instanceof Error ? err.message : "Upload failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }

  // Extract text and upload as TXT to OSS
  let textUrl: string | null = null;
  try {
    console.log(`[documents/upload] starting extractText for "${fileName}" (type=${fileType}, ext=${ext})`);
    const extractStart = Date.now();
    const text = await extractText(fileName, fileType, buffer);
    const extractMs = Date.now() - extractStart;
    console.log(`[documents/upload] extractText done in ${extractMs}ms, result=${text === null ? "null" : `${text.length} chars`}`);
    if (text) {
      const txtKey = `${folder}/${fileId}.txt`;
      console.log(`[documents/upload] uploading extracted text to OSS key="${txtKey}" (${text.length} chars)`);
      textUrl = await uploadTextToOSS(txtKey, text);
      console.log(`[documents/upload] text upload done textUrl="${textUrl}"`);
    } else {
      console.log(`[documents/upload] extractText returned null, skipping text upload`);
    }
  } catch (err) {
    console.error("[documents/upload] extractText error:", err);
    // Continue without extracted text
  }

  // Without skillId: return file info only (no DB record)
  if (!skillId) {
    console.log(`[documents/upload] DONE (no skillId) fileName="${fileName}" textUrl=${textUrl ?? "null"}`);
    return NextResponse.json({
      fileName,
      fileUrl,
      textUrl,
      mediaType: fileType,
      fileSize: buffer.length,
    });
  }

  // With skillId: save to database
  const docId = crypto.randomUUID();
  console.log(`[documents/upload] saving to DB docId=${docId} skillId=${skillId} textUrl=${textUrl ?? "null"}`);
  await db.insert(skillDocuments).values({
    id: docId,
    skillId,
    fileName,
    fileUrl,
    textUrl,
    mediaType: fileType,
    fileSize: buffer.length,
  });
  const [doc] = await db
    .select()
    .from(skillDocuments)
    .where(eq(skillDocuments.id, docId));

  console.log(`[documents/upload] DONE docId=${docId} fileName="${fileName}"`);
  return NextResponse.json(doc);
}
