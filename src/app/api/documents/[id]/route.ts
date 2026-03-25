import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { skillDocuments, skills } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { deleteFromOSS, ossUrlToKey } from "@/lib/oss";
import { verifyTeamMembership } from "@/lib/team-auth";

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

  const [skill] = await db
    .select()
    .from(skills)
    .where(eq(skills.id, doc.skillId));

  if (!skill) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  if (skill.teamId) {
    const membership = await verifyTeamMembership(skill.teamId, user.id);
    if (!membership) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }
  } else if (skill.userId !== user.id) {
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
