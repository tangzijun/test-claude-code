"use client";

import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import type { Team } from "@/hooks/use-teams";

interface TeamCardProps {
  team: Team;
}

export function TeamCard({ team }: TeamCardProps) {
  const router = useRouter();

  return (
    <div
      className="flex items-center justify-between rounded-lg border p-4 cursor-pointer hover:bg-accent/50 transition-colors"
      onClick={() => router.push(`/console/teams/${team.id}`)}
    >
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-medium truncate">{team.name}</span>
          <Badge variant={team.role === "owner" ? "default" : "secondary"} className="text-xs shrink-0">
            {team.role === "owner" ? "拥有者" : "成员"}
          </Badge>
        </div>
        {team.description && (
          <p className="text-sm text-muted-foreground truncate mt-0.5">
            {team.description}
          </p>
        )}
      </div>
      <span className="text-xs text-muted-foreground shrink-0 ml-4">
        {team.memberCount} 位成员
      </span>
    </div>
  );
}
