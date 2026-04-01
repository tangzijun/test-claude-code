import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { skillDocuments, skills } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { deleteFromOSS, ossUrlToKey } from "@/lib/oss";
import { verifySkillAccess } from "@/lib/skills/access";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getUser();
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

  const skill = await verifySkillAccess(doc.skillId, user.id);
  if (!skill) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  // Delete files from OSS
  await Promise.allSettled([
    doc.fileUrl ? deleteFromOSS(ossUrlToKey(doc.fileUrl)) : Promise.resolve(),
    doc.textUrl ? deleteFromOSS(ossUrlToKey(doc.textUrl)) : Promise.resolve(),
  ]);

  await db.delete(skillDocuments).where(eq(skillDocuments.id, id));

  return NextResponse.json({ success: true });
}
