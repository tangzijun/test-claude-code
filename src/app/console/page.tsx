export const dynamic = "force-dynamic";

import Link from "next/link";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { skills, skillDocuments, skillVersions } from "@/lib/db/schema";
import { eq, desc, sql, and, isNull } from "drizzle-orm";
import { Button } from "@/components/ui/button";
import { SkillsList } from "@/components/skills/skills-list";

export default async function ConsolePage() {
  const user = await getUser();
  if (!user) return null;

  const userSkills = await db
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
    .where(and(eq(skills.userId, user.id), isNull(skills.teamId)))
    .groupBy(skills.id)
    .orderBy(desc(skills.createdAt));

  const serialized = userSkills.map((s) => ({
    ...s,
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
  }));

  return (
    <div className="flex h-full flex-col gap-4 overflow-hidden">
      <div className="flex shrink-0 items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">我的技能</h1>
          <p className="text-muted-foreground">
            创建和管理你的自定义 AI 技能
          </p>
        </div>
        <Button asChild>
          <Link href="/console/skills/new">创建技能</Link>
        </Button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <SkillsList initialData={serialized} />
      </div>
    </div>
  );
}
