import Link from "next/link";
import { and, desc, eq, sql } from "drizzle-orm";
import { Button } from "@/components/ui/button";
import { SkillsList } from "@/components/skills/skills-list";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { orgMembers, skillDocuments, skills, skillVersions } from "@/lib/db/schema";
import { requireOrgMember } from "@/lib/org-member";

export const dynamic = "force-dynamic";

export default async function ConsoleOrgHomePage({
  params,
}: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await params;
  const user = await getUser();

  if (!user) {
    return null;
  }

  await requireOrgMember(user.id, orgId);

  const [membership] = await db
    .select({ role: orgMembers.role })
    .from(orgMembers)
    .where(and(eq(orgMembers.userId, user.id), eq(orgMembers.orgId, orgId)));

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

  const canManageOrg = membership?.role === "owner" || membership?.role === "admin";

  return (
    <div className="flex h-full flex-col gap-4 overflow-hidden">
      <div className="flex shrink-0 items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Agents</h1>
          <p className="text-muted-foreground">当前企业下的 Agent 列表会显示在企业管理后台右侧区域</p>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild variant="outline">
            <Link href={`/orgs/${orgId}/conversations`}>查看会话</Link>
          </Button>
          {canManageOrg && (
            <Button asChild>
              <Link href={`/orgs/${orgId}/agents/new`}>创建 Agent</Link>
            </Button>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-6 pb-8">
        <SkillsList initialData={serialized} orgId={orgId} readOnly={!canManageOrg} />
      </div>
    </div>
  );
}
