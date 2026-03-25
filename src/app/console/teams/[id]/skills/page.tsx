"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { SkillsList } from "@/components/skills/skills-list";
import { useTeam } from "@/hooks/use-teams";

export default function OrgSkillsPage() {
  const { id: teamId } = useParams<{ id: string }>();
  const { data: team } = useTeam(teamId);
  const isManager = team?.currentUserRole === "owner" || team?.currentUserRole === "admin";

  return (
    <div className="flex h-full flex-col gap-4 overflow-hidden">
      <div className="flex shrink-0 items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">团队技能</h2>
          <p className="text-sm text-muted-foreground">
            团队成员共享的 AI 技能
          </p>
        </div>
        {isManager && (
          <Button asChild>
            <Link href={`/console/teams/${teamId}/skills/new`}>创建技能</Link>
          </Button>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <SkillsList teamId={teamId} readOnly={!isManager} />
      </div>
    </div>
  );
}
