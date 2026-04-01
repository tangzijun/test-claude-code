import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { skills } from "@/lib/db/schema";
import { getUser } from "@/lib/auth-server";
import { readSkillMdRaw } from "@/lib/skills/filesystem";
import { EditSkillPageClient } from "@/app/console/skills/[id]/edit-skill-page";
import { StartConversationButton } from "@/components/chat/start-conversation-button";

export default async function OrgAgentEditPage({
  params,
}: {
  params: Promise<{ orgId: string; agentId: string }>;
}) {
  const { orgId, agentId } = await params;
  const user = await getUser();
  if (!user) notFound();

  const [skill] = await db
    .select()
    .from(skills)
    .where(and(eq(skills.id, agentId), eq(skills.orgId, orgId)));

  if (!skill) notFound();

  let rawSkillMd: string | null = null;
  if (skill.dirPath) {
    try {
      rawSkillMd = await readSkillMdRaw(user.id, skill.id);
    } catch {
      // legacy or missing file; keep page usable
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4 flex items-center justify-between gap-3">
        <Link
          href={`/orgs/${orgId}/agents`}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path d="M15 19l-7-7 7-7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          返回 Agent 列表
        </Link>
        <StartConversationButton orgId={orgId} agentId={agentId} />
      </div>
      <EditSkillPageClient skill={skill} rawSkillMd={rawSkillMd} orgId={orgId} />
    </div>
  );
}
