"use client";

import { useState } from "react";
import { useParams, redirect } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { SkillForm } from "@/components/skills/skill-form";
import { SkillCreatorChat } from "@/components/skills/skill-creator-chat";
import { PendingDocumentUpload } from "@/components/skills/pending-document-upload";
import { type PendingDoc } from "@/hooks/use-documents";
import { useTeam } from "@/hooks/use-teams";

type CreateMode = "manual" | "ai";

export default function NewOrgSkillPage() {
  const { id: teamId } = useParams<{ id: string }>();
  const { data: team, isLoading } = useTeam(teamId);
  const [pendingDocs, setPendingDocs] = useState<PendingDoc[]>([]);
  const [mode, setMode] = useState<CreateMode>("ai");

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12 text-muted-foreground">
        加载中...
      </div>
    );
  }

  if (team && team.currentUserRole !== "owner" && team.currentUserRole !== "admin") {
    redirect(`/console/teams/${teamId}/skills`);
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

      <div className="flex justify-center mb-6">
        <div className="flex gap-1 rounded-md border p-0.5">
          <Button
            type="button"
            variant={mode === "ai" ? "default" : "ghost"}
            size="sm"
            onClick={() => setMode("ai")}
          >
            AI 生成
          </Button>
          <Button
            type="button"
            variant={mode === "manual" ? "default" : "ghost"}
            size="sm"
            onClick={() => setMode("manual")}
          >
            手动创建
          </Button>
        </div>
      </div>

      {mode === "ai" ? (
        <SkillCreatorChat teamId={teamId} />
      ) : (
        <SkillForm pendingDocs={pendingDocs} teamId={teamId}>
          <PendingDocumentUpload docs={pendingDocs} onChange={setPendingDocs} />
        </SkillForm>
      )}
    </div>
  );
}
