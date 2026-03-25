"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { SkillCard } from "@/components/skills/skill-card";
import { useConsoleSkills, type ConsoleSkill } from "@/hooks/use-skills";
import { useTeamSkills } from "@/hooks/use-team-skills";

interface SkillsListProps {
  initialData?: ConsoleSkill[];
  teamId?: string;
  readOnly?: boolean;
}

export function SkillsList({ initialData, teamId, readOnly }: SkillsListProps) {
  const isTeamMode = !!teamId;
  const { data: personalSkills = [] } = useConsoleSkills(initialData, !isTeamMode);
  const { data: teamSkills = [], isLoading } = useTeamSkills(teamId ?? "");

  const skills = isTeamMode ? teamSkills : personalSkills;
  const createHref = isTeamMode
    ? `/console/teams/${teamId}/skills/new`
    : "/console/skills/new";

  if (isTeamMode && isLoading) {
    return (
      <div className="flex items-center justify-center py-12 text-muted-foreground">
        加载中...
      </div>
    );
  }

  if (skills.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed p-12 text-center">
        <h3 className="text-lg font-semibold">还没有技能</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          {isTeamMode ? "创建团队的第一个 AI 技能" : "创建你的第一个 AI 技能开始使用"}
        </p>
        {!readOnly && (
          <Button asChild className="mt-4">
            <Link href={createHref}>创建第一个技能</Link>
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {skills.map((skill) => (
        <SkillCard key={skill.id} skill={skill} teamId={teamId} readOnly={readOnly} />
      ))}
    </div>
  );
}
