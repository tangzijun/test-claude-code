import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/lib/db";
import { skillDocuments, skills } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { deleteDocument } from "@/lib/skills/filesystem";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Find document and verify ownership through skill
  const [doc] = await db
    .select()
    .from(skillDocuments)
    .where(eq(skillDocuments.id, id));

  if (!doc) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const [skill] = await db
    .select()
    .from(skills)
    .where(eq(skills.id, doc.skillId));

  if (!skill || skill.userId !== user.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  // Delete from filesystem
  try {
    await deleteDocument(user.id, skill.id, doc.fileName);
  } catch {
    // Continue even if filesystem deletion fails
  }

  await db.delete(skillDocuments).where(eq(skillDocuments.id, id));

  return NextResponse.json({ success: true });
}
