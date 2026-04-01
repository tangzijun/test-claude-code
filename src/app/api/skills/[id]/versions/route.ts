import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { skills, skillVersions, user as userTable } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";
import { verifySkillAccess } from "@/lib/skills/access";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const skill = await verifySkillAccess(id, user.id);
  if (!skill) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const versions = await db
    .select({
      id: skillVersions.id,
      version: skillVersions.version,
      name: skillVersions.name,
      description: skillVersions.description,
      createdBy: skillVersions.createdBy,
      createdByName: userTable.name,
      createdAt: skillVersions.createdAt,
    })
    .from(skillVersions)
    .leftJoin(userTable, eq(skillVersions.createdBy, userTable.id))
    .where(eq(skillVersions.skillId, id))
    .orderBy(desc(skillVersions.version));

  // Prepend current version
  const maxVersion = versions.length > 0 ? versions[0].version : 0;
  const current = {
    id: "current",
    version: maxVersion + 1,
    name: skill.name,
    description: skill.description,
    createdBy: null,
    createdByName: null,
    createdAt: skill.updatedAt,
    isCurrent: true,
  };

  return NextResponse.json([current, ...versions.map(v => ({ ...v, isCurrent: false }))]);
}
