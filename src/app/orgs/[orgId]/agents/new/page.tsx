"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { SkillForm } from "@/components/skills/skill-form";
import { PendingDocumentUpload } from "@/components/skills/pending-document-upload";
import { type PendingDoc } from "@/hooks/use-documents";

export default function NewOrgAgentPage() {
  const params = useParams<{ orgId: string }>();
  const orgId = params.orgId;
  const [pendingDocs, setPendingDocs] = useState<PendingDoc[]>([]);

  return (
    <div className="mx-auto max-w-2xl">
      <Link
        href={`/orgs/${orgId}/agents`}
        className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path d="M15 19l-7-7 7-7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        返回 Agent 列表
      </Link>

      <div className="mb-6 flex justify-center">
        <div className="rounded-md border bg-muted/20 px-3 py-2 text-sm text-muted-foreground">
          新路由下先提供手动创建；AI 生成入口后续接到企业上下文。
        </div>
      </div>

      <SkillForm orgId={orgId}>
        <PendingDocumentUpload docs={pendingDocs} onChange={setPendingDocs} />
      </SkillForm>

      <div className="mt-4 flex justify-end">
        <Button asChild variant="ghost" size="sm">
          <Link href="/console/skills/new">旧创建页</Link>
        </Button>
      </div>
    </div>
  );
}
