import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { skills, teams } from "@/lib/db/schema";
import { eq, and, desc, isNull, inArray } from "drizzle-orm";
import { getUserTeamIds } from "@/lib/team-auth";

export async function GET() {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const personalSkills = await db
    .select({
      id: skills.id,
      name: skills.name,
      category: skills.category,
      description: skills.description,
      teamId: skills.teamId,
    })
    .from(skills)
    .where(
      and(eq(skills.userId, user.id), eq(skills.enabled, true), isNull(skills.teamId))
    )
    .orderBy(desc(skills.createdAt));

  const personalResult = personalSkills.map((s) => ({
    ...s,
    teamName: null as string | null,
  }));

  // Fetch team skills
  const teamIds = await getUserTeamIds(user.id);
  let teamResult: typeof personalResult = [];
  if (teamIds.length > 0) {
    const teamSkills = await db
      .select({
        id: skills.id,
        name: skills.name,
        category: skills.category,
        description: skills.description,
        teamId: skills.teamId,
        teamName: teams.name,
      })
      .from(skills)
      .innerJoin(teams, eq(skills.teamId, teams.id))
      .where(and(inArray(skills.teamId, teamIds), eq(skills.enabled, true)))
      .orderBy(desc(skills.createdAt));

    teamResult = teamSkills;
  }

  return NextResponse.json([...personalResult, ...teamResult]);
}
