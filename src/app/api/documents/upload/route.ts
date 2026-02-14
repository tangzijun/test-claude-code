import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/lib/db";
import { skillDocuments, skills } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";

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

  // Upload to Supabase Storage
  const filePath = `${user.id}/${skillId}/${Date.now()}-${file.name}`;
  const { error: uploadError } = await supabase.storage
    .from("skill-documents")
    .upload(filePath, file);

  if (uploadError) {
    return NextResponse.json(
      { error: "Upload failed: " + uploadError.message },
      { status: 500 }
    );
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from("skill-documents").getPublicUrl(filePath);

  // Extract text content
  let content = "";
  if (
    file.type === "text/plain" ||
    file.name.endsWith(".txt") ||
    file.name.endsWith(".md") ||
    file.type === "text/markdown"
  ) {
    content = await file.text();
  } else if (file.type === "application/pdf") {
    // For PDF files, store a placeholder - full PDF extraction would require a library
    content = `[PDF document: ${file.name}]`;
  }

  // Save to database
  const [doc] = await db
    .insert(skillDocuments)
    .values({
      skillId,
      fileName: file.name,
      fileUrl: publicUrl,
      content,
      fileSize: file.size,
    })
    .returning();

  return NextResponse.json(doc);
}
