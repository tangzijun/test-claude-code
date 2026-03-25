"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { TeamCard } from "@/components/teams/team-card";
import {
  useTeams,
  type Team,
} from "@/hooks/use-teams";

interface TeamListProps {
  initialData: Team[];
}

export function TeamList({ initialData }: TeamListProps) {
  const { data: teams = [] } = useTeams(initialData);

  if (teams.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed p-12 text-center">
        <h3 className="text-lg font-semibold">还没有团队</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          创建你的第一个团队，邀请成员一起协作
        </p>
        <Button asChild className="mt-4">
          <Link href="/console/teams/new">创建第一个团队</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {teams.map((team) => (
        <TeamCard key={team.id} team={team} />
      ))}
    </div>
  );
}
