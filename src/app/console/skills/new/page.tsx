"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { SkillForm } from "@/components/skills/skill-form";
import { SkillCreatorChat } from "@/components/skills/skill-creator-chat";
import { PendingDocumentUpload } from "@/components/skills/pending-document-upload";
import { type PendingDoc } from "@/hooks/use-documents";

type CreateMode = "manual" | "ai";

export default function NewSkillPage() {
  const [pendingDocs, setPendingDocs] = useState<PendingDoc[]>([]);
  const [mode, setMode] = useState<CreateMode>("ai");

  return (
    <div className="mx-auto max-w-2xl">
      <Link
        href="/console"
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
        <SkillCreatorChat />
      ) : (
        <SkillForm pendingDocs={pendingDocs}>
          <PendingDocumentUpload docs={pendingDocs} onChange={setPendingDocs} />
        </SkillForm>
      )}
    </div>
  );
}
