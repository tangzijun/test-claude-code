"use client";

import { useState } from "react";
import { useParams, redirect } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { SkillForm } from "@/components/skills/skill-form";
import { SkillCreatorChat } from "@/components/skills/skill-creator-chat";
import { DocumentUpload } from "@/components/skills/document-upload";
import { VersionHistory } from "@/components/skills/version-history";
import { useTeamSkill } from "@/hooks/use-team-skills";
import { useTeam } from "@/hooks/use-teams";
import { useSkillVersions } from "@/hooks/use-skill-versions";
import { format } from "date-fns";
import { zhCN } from "date-fns/locale";

export default function EditOrgSkillPage() {
  const { id: teamId, skillId } = useParams<{
    id: string;
    skillId: string;
  }>();
  const { data: team, isLoading: teamLoading } = useTeam(teamId);
  const { data: skill, isLoading, refetch } = useTeamSkill(teamId, skillId);
  const [showAiOptimize, setShowAiOptimize] = useState(false);
  const { data: versions } = useSkillVersions(skillId);
  const currentVersion = versions?.[0]?.version;

  if (isLoading || teamLoading) {
    return (
      <div className="flex items-center justify-center py-12 text-muted-foreground">
        加载中...
      </div>
    );
  }

  if (team && team.currentUserRole !== "owner" && team.currentUserRole !== "admin") {
    redirect(`/console/teams/${teamId}/skills`);
  }

  if (!skill) {
    return (
      <div className="flex items-center justify-center py-12 text-muted-foreground">
        技能不存在
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <Link
        href={`/console/teams/${teamId}/skills`}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors mb-4"
      >
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path d="M15 19l-7-7 7-7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        返回
      </Link>
      {showAiOptimize ? (
        <div className="space-y-4">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowAiOptimize(false)}
          >
            ← 返回手动编辑
          </Button>
          <SkillCreatorChat
            teamId={teamId}
            initialData={skill}
            onSaved={async () => {
              await refetch();
              setShowAiOptimize(false);
            }}
          />
        </div>
      ) : (
        <div>
          <div className="mb-2 flex items-center justify-end gap-3">
            {currentVersion != null && (
              <span className="text-xs text-muted-foreground">
                版本v{currentVersion}
                {versions?.[0]?.createdAt && (
                  <> · 最近修改:{format(new Date(versions[0].createdAt), "yyyy年MM月dd日 HH:mm", { locale: zhCN })}</>
                )}
              </span>
            )}
            <VersionHistory skillId={skillId}>
              <button type="button" className="text-sm text-muted-foreground underline-offset-4 hover:underline hover:text-foreground transition-colors cursor-pointer">
                版本历史
              </button>
            </VersionHistory>
          </div>
          <SkillForm
            initialData={skill}
            teamId={teamId}
            onAiOptimize={() => setShowAiOptimize(true)}
          >
            <DocumentUpload skillId={skillId} />
          </SkillForm>
        </div>
      )}
    </div>
  );
}
