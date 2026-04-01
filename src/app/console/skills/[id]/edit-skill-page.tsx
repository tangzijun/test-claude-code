"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { SkillForm } from "@/components/skills/skill-form";
import { SkillCreatorChat, type SavedSkillData } from "@/components/skills/skill-creator-chat";
import { DocumentUpload } from "@/components/skills/document-upload";
import { VersionHistory } from "@/components/skills/version-history";
import { useSkillVersions } from "@/hooks/use-skill-versions";
import { format } from "date-fns";
import { zhCN } from "date-fns/locale";

interface EditSkillPageClientProps {
  skill: {
    id: string;
    name: string;
    description: string | null;
    systemPrompt: string | null;
    model?: string | null;
  };
  rawSkillMd: string | null;
  orgId?: string;
}

export function EditSkillPageClient({ skill: initialSkill, rawSkillMd: initialRawSkillMd, orgId }: EditSkillPageClientProps) {
  const router = useRouter();
  const [showAiOptimize, setShowAiOptimize] = useState(false);
  const [skill, setSkill] = useState(initialSkill);
  const [rawSkillMd, setRawSkillMd] = useState(initialRawSkillMd);
  const { data: versions } = useSkillVersions(initialSkill.id);
  const currentVersion = versions?.[0]?.version;

  const handleSaved = (data: SavedSkillData) => {
    setSkill({
      ...skill,
      name: data.name,
      description: data.description,
      systemPrompt: data.systemPrompt,
      model: data.model,
    });
    setRawSkillMd(data.rawSkillMd);
    setShowAiOptimize(false);
    router.refresh();
  };

  if (showAiOptimize) {
    return (
      <div className="space-y-4">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setShowAiOptimize(false)}
        >
          ← 返回手动编辑
        </Button>
        <SkillCreatorChat
          initialData={skill}
          onSaved={handleSaved}
        />
      </div>
    );
  }

  return (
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
        <VersionHistory skillId={skill.id}>
          <button type="button" className="text-sm text-muted-foreground underline-offset-4 hover:underline hover:text-foreground transition-colors cursor-pointer">
            版本历史
          </button>
        </VersionHistory>
      </div>
      <SkillForm
        key={`${skill.name}-${rawSkillMd?.length}`}
        initialData={skill}
        initialRawContent={rawSkillMd}
        orgId={orgId}
        onAiOptimize={() => setShowAiOptimize(true)}
      >
        <DocumentUpload skillId={skill.id} />
      </SkillForm>
    </div>
  );
}
