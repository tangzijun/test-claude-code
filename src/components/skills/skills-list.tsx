"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { SkillCard } from "@/components/skills/skill-card";
import { useConsoleSkills, type ConsoleSkill } from "@/hooks/use-skills";

interface SkillsListProps {
  initialData?: ConsoleSkill[];
  orgId?: string;
  readOnly?: boolean;
}

export function SkillsList({ initialData, orgId, readOnly }: SkillsListProps) {
  const { data: skills = [] } = useConsoleSkills(initialData, true, orgId);
  const createHref = orgId ? `/orgs/${orgId}/agents/new` : "/console/skills/new";

  if (skills.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed p-12 text-center">
        <h3 className="text-lg font-semibold">还没有 Agent</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          创建你的第一个 Agent 开始使用
        </p>
        {!readOnly && (
          <Button asChild className="mt-4">
            <Link href={createHref}>创建第一个 Agent</Link>
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(18rem,20rem))] gap-6">
      {skills.map((skill) => (
        <SkillCard key={skill.id} skill={skill} orgId={orgId} readOnly={readOnly} />
      ))}
    </div>
  );
}
