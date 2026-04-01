import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { Button } from "@/components/ui/button";
import { SkillsList } from "@/components/skills/skills-list";
import { db } from "@/lib/db";
import { skillDocuments, skills, skillVersions } from "@/lib/db/schema";

export const dynamic = "force-dynamic";

export default async function OrgAgentsPage({
  params,
}: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await params;

  const orgSkills = await db
    .select({
      id: skills.id,
      orgId: skills.orgId,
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
    .where(eq(skills.orgId, orgId))
    .groupBy(skills.id)
    .orderBy(desc(skills.createdAt));

  const serialized = orgSkills.map((skill) => ({
    ...skill,
    createdAt: skill.createdAt.toISOString(),
    updatedAt: skill.updatedAt.toISOString(),
  }));

  return (
    <div className="flex h-full flex-col gap-4 overflow-hidden">
      <div className="flex shrink-0 items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">企业 Agent</h1>
          <p className="text-muted-foreground">查看并管理当前企业下的 Agent</p>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild variant="outline">
            <Link href={`/orgs/${orgId}/conversations`}>查看会话</Link>
          </Button>
          <Button asChild>
            <Link href={`/orgs/${orgId}/agents/new`}>创建 Agent</Link>
          </Button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-6 pb-8">
        <SkillsList initialData={serialized} orgId={orgId} />
      </div>
    </div>
  );
}
