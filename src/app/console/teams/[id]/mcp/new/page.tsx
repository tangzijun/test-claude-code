"use client";

import { useParams, redirect } from "next/navigation";
import Link from "next/link";
import { McpServerForm } from "@/components/mcp/mcp-server-form";
import { useTeam } from "@/hooks/use-teams";

export default function NewOrgMcpServerPage() {
  const { id: teamId } = useParams<{ id: string }>();
  const { data: team, isLoading } = useTeam(teamId);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12 text-muted-foreground">
        加载中...
      </div>
    );
  }

  if (team && team.currentUserRole !== "owner" && team.currentUserRole !== "admin") {
    redirect(`/console/teams/${teamId}/mcp`);
  }

  return (
    <div className="mx-auto max-w-2xl">
      <Link
        href={`/console/teams/${teamId}/mcp`}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors mb-4"
      >
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path d="M15 19l-7-7 7-7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        返回
      </Link>
      <McpServerForm teamId={teamId} />
    </div>
  );
}
