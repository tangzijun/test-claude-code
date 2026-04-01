import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { skills, user as userTable } from "@/lib/db/schema";
import { eq, and, desc } from "drizzle-orm";
import { requireOrgMember } from "@/lib/org-member";

export async function GET(req: Request) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const orgId = searchParams.get("orgId")?.trim();

  if (!orgId) {
    return NextResponse.json({ error: "orgId is required" }, { status: 400 });
  }

  await requireOrgMember(user.id, orgId);

  const orgSkills = await db
    .select({
      id: skills.id,
      orgId: skills.orgId,
      name: skills.name,
      category: skills.category,
      description: skills.description,
      model: skills.model,
      avatarId: skills.avatarId,
      jobTitle: skills.jobTitle,
      creatorName: userTable.name,
    })
    .from(skills)
    .leftJoin(userTable, eq(skills.userId, userTable.id))
    .where(and(eq(skills.orgId, orgId), eq(skills.enabled, true)))
    .orderBy(desc(skills.createdAt));

  return NextResponse.json(orgSkills);
}
