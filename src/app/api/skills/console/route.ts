import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { skills, skillDocuments, skillVersions } from "@/lib/db/schema";
import { eq, desc, sql } from "drizzle-orm";

export async function GET() {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userSkills = await db
    .select({
      id: skills.id,
      name: skills.name,
      category: skills.category,
      description: skills.description,
      model: skills.model,
      enabled: skills.enabled,
      createdAt: skills.createdAt,
      updatedAt: skills.updatedAt,
      docCount: sql<number>`count(DISTINCT ${skillDocuments.id})`.mapWith(Number),
      versionCount: sql<number>`count(DISTINCT ${skillVersions.id})`.mapWith(Number),
      avatarId: skills.avatarId,
      jobTitle: skills.jobTitle,
    })
    .from(skills)
    .leftJoin(skillDocuments, eq(skills.id, skillDocuments.skillId))
    .leftJoin(skillVersions, eq(skills.id, skillVersions.skillId))
    .where(eq(skills.userId, user.id))
    .groupBy(skills.id)
    .orderBy(desc(skills.createdAt));

  return NextResponse.json(userSkills);
}
