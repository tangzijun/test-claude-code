import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { skills, skillDocuments, skillVersions } from "@/lib/db/schema";
import { eq, desc, sql } from "drizzle-orm";
import { verifyTeamMembership, verifyTeamManager } from "@/lib/team-auth";
import { parseSkillMd } from "@/lib/skills/parser";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: teamId } = await params;
  const membership = await verifyTeamMembership(teamId, user.id);
  if (!membership) {
    return NextResponse.json({ error: "Not a member" }, { status: 403 });
  }

  const teamSkills = await db
    .select({
      id: skills.id,
      name: skills.name,
      category: skills.category,
      description: skills.description,
      enabled: skills.enabled,
      createdAt: skills.createdAt,
      updatedAt: skills.updatedAt,
      docCount: sql<number>`count(DISTINCT ${skillDocuments.id})`.mapWith(Number),
      versionCount: sql<number>`count(DISTINCT ${skillVersions.id})`.mapWith(Number),
    })
    .from(skills)
    .leftJoin(skillDocuments, eq(skills.id, skillDocuments.skillId))
    .leftJoin(skillVersions, eq(skills.id, skillVersions.skillId))
    .where(eq(skills.teamId, teamId))
    .groupBy(skills.id)
    .orderBy(desc(skills.createdAt));

  return NextResponse.json(teamSkills);
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: teamId } = await params;
  const manager = await verifyTeamManager(teamId, user.id);
  if (!manager) {
    return NextResponse.json({ error: "Admin or owner only" }, { status: 403 });
  }

  const body = await req.json();
  const { rawSkillMd } = body;

  let skillName: string;
  let skillDescription: string | null;
  let skillSystemPrompt: string | null;
  let skillCategory: string | null;

  if (rawSkillMd !== undefined) {
    const parsed = parseSkillMd(rawSkillMd);
    skillName = parsed.metadata.name;
    skillDescription = parsed.metadata.description || null;
    skillSystemPrompt = parsed.instructions || null;
    skillCategory = parsed.metadata.category || null;
  } else {
    const { name, description, systemPrompt, category } = body;
    skillName = name?.trim();
    skillDescription = description || null;
    skillSystemPrompt = systemPrompt?.trim() || null;
    skillCategory = category || null;
  }

  if (!skillName) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }

  const skillId = crypto.randomUUID();
  await db.insert(skills).values({
    id: skillId,
    userId: user.id,
    teamId,
    name: skillName,
    category: skillCategory,
    description: skillDescription,
    systemPrompt: skillSystemPrompt,
    dirPath: null,
  });

  const [created] = await db
    .select()
    .from(skills)
    .where(eq(skills.id, skillId));

  return NextResponse.json(created, { status: 201 });
}
