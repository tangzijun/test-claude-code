import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/lib/db";
import { skillDocuments, skills } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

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

  // Delete from storage (extract path from URL)
  try {
    const url = new URL(doc.fileUrl);
    const storagePath = url.pathname.split("/storage/v1/object/public/skill-documents/")[1];
    if (storagePath) {
      await supabase.storage
        .from("skill-documents")
        .remove([decodeURIComponent(storagePath)]);
    }
  } catch {
    // Continue even if storage deletion fails
  }

  await db.delete(skillDocuments).where(eq(skillDocuments.id, id));

  return NextResponse.json({ success: true });
}
