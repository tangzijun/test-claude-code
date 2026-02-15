import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/lib/db";
import { skillDocuments, skills } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { saveDocument, isTextFile } from "@/lib/skills/filesystem";

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await req.formData();
  const file = formData.get("file") as File;
  const skillId = formData.get("skillId") as string;

  if (!file || !skillId) {
    return NextResponse.json(
      { error: "File and skillId are required" },
      { status: 400 }
    );
  }

  // Verify skill ownership
  const [skill] = await db
    .select()
    .from(skills)
    .where(and(eq(skills.id, skillId), eq(skills.userId, user.id)));

  if (!skill) {
    return NextResponse.json({ error: "Skill not found" }, { status: 404 });
  }

  // Save to filesystem
  const buffer = Buffer.from(await file.arrayBuffer());
  let filePath: string;
  try {
    filePath = await saveDocument(user.id, skillId, file.name, buffer);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Upload failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  // Extract text content for legacy compatibility
  let content: string | null = null;
  if (isTextFile(file.name)) {
    content = buffer.toString("utf-8");
  }

  // Save to database
  const [doc] = await db
    .insert(skillDocuments)
    .values({
      skillId,
      fileName: file.name,
      filePath,
      content,
      fileSize: file.size,
    })
    .returning();

  return NextResponse.json(doc);
}
