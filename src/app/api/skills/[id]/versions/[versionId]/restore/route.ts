import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { skills, skillVersions } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { saveSkillVersion } from "@/lib/skills/versioning";
import { writeSkillMdRaw } from "@/lib/skills/filesystem";
import { verifySkillAccess } from "@/lib/skills/access";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string; versionId: string }> }
) {
  const { id, versionId } = await params;
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const skill = await verifySkillAccess(id, user.id);
  if (!skill) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Get the version to restore
  const [version] = await db
    .select()
    .from(skillVersions)
    .where(
      and(
        eq(skillVersions.id, versionId),
        eq(skillVersions.skillId, id)
      )
    );

  if (!version) {
    return NextResponse.json({ error: "Version not found" }, { status: 404 });
  }

  // Save current state as a new version before restoring
  await saveSkillVersion(id, user.id);

  // Restore skill from version data
  await db
    .update(skills)
    .set({
      name: version.name,
      category: version.category,
      description: version.description,
      systemPrompt: version.systemPrompt,
      updatedAt: new Date(),
    })
    .where(eq(skills.id, id));

  // Sync rawSkillMd to filesystem if available
  if (version.rawSkillMd && skill.dirPath) {
    try {
      await writeSkillMdRaw(skill.userId, id, version.rawSkillMd);
    } catch (err) {
      console.error("Failed to restore SKILL.md:", err);
    }
  }

  const [updated] = await db
    .select()
    .from(skills)
    .where(eq(skills.id, id));

  return NextResponse.json(updated);
}
