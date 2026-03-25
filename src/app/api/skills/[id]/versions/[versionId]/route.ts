import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { skillVersions } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { verifySkillAccess } from "@/lib/skills/access";

export async function GET(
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

  return NextResponse.json(version);
}
