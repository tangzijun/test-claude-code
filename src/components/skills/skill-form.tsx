"use client";

import { useRouter } from "next/navigation";
import { useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { toast } from "sonner";
import { parseSkillMd, serializeSkillMd } from "@/lib/skills/parser";
import { SKILL_CATEGORIES } from "@/lib/skills/categories";
import { useCreateSkill, useUpdateSkill } from "@/hooks/use-skills";
import { useCreateTeamSkill, useUpdateTeamSkill } from "@/hooks/use-team-skills";
import { type PendingDoc } from "@/hooks/use-documents";

type EditMode = "structured" | "raw";

interface SkillFormProps {
  initialData?: {
    id: string;
    name: string;
    category?: string | null;
    description: string | null;
    systemPrompt: string | null;
  };
  initialRawContent?: string | null;
  pendingDocs?: PendingDoc[];
  children?: React.ReactNode;
  teamId?: string;
  onAiOptimize?: () => void;
}

export function SkillForm({ initialData, initialRawContent, pendingDocs, children, teamId, onAiOptimize }: SkillFormProps) {
  const router = useRouter();
  const isEditing = !!initialData;
  const isTeamMode = !!teamId;
  const createSkill = useCreateSkill();
  const updateSkill = useUpdateSkill();
  const createTeamSkill = useCreateTeamSkill();
  const updateTeamSkill = useUpdateTeamSkill();
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<EditMode>("structured");
  const [name, setName] = useState(initialData?.name || "");
  const [category, setCategory] = useState(initialData?.category || "");
  const [description, setDescription] = useState(
    initialData?.description || ""
  );
  const [systemPrompt, setSystemPrompt] = useState(
    initialData?.systemPrompt || ""
  );

  const DEFAULT_SKILL_MD = `---
name: ""
description: ""
---

`;

  const [rawContent, setRawContent] = useState(
    initialRawContent ||
      (initialData
        ? serializeSkillMd(
            {
              name: initialData.name,
              description: initialData.description ?? undefined,
            },
            initialData.systemPrompt || ""
          )
        : DEFAULT_SKILL_MD)
  );

  const switchToRaw = useCallback(() => {
    const content = serializeSkillMd(
      {
        name,
        description: description || undefined,
        category: category || undefined,
      },
      systemPrompt
    );
    setRawContent(content);
    setMode("raw");
  }, [name, description, category, systemPrompt]);

  const switchToStructured = useCallback(() => {
    const parsed = parseSkillMd(rawContent);
    setName(parsed.metadata.name);
    setCategory(parsed.metadata.category || "");
    setDescription(parsed.metadata.description || "");
    setSystemPrompt(parsed.instructions);
    setMode("structured");
  }, [rawContent]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (mode === "structured" && (!name.trim() || !systemPrompt.trim())) {
      toast.error("名称和系统提示词为必填项");
      return;
    }

    if (mode === "raw") {
      const parsed = parseSkillMd(rawContent);
      if (!parsed.metadata.name || parsed.metadata.name === "Untitled") {
        toast.error("请在 SKILL.md 中填写 name 字段");
        return;
      }
    }

    setLoading(true);

    let body: Record<string, unknown>;
    if (mode === "raw") {
      body = { rawSkillMd: rawContent };
    } else {
      body = {
        name: name.trim(),
        category: category || null,
        description: description.trim() || null,
        systemPrompt: systemPrompt.trim(),
      };
    }

    const successRedirect = isTeamMode
      ? `/console/teams/${teamId}/skills`
      : "/console";
    const onDone = () => {
      toast.success(isEditing ? "技能已更新" : "技能已创建");
      router.push(successRedirect);
    };
    const onFail = () => {
      toast.error("保存技能失败");
      setLoading(false);
    };

    // Link pre-uploaded OSS files to the newly created skill (no re-upload)
    const linkDocuments = async (skillId: string) => {
      if (!pendingDocs || pendingDocs.length === 0) return;
      const results = await Promise.allSettled(
        pendingDocs.map(async (doc) => {
          const res = await fetch("/api/documents", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              skillId,
              fileName: doc.fileName,
              fileUrl: doc.fileUrl,
              textUrl: doc.textUrl,
              mediaType: doc.mediaType,
              fileSize: doc.fileSize,
            }),
          });
          if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(err.error || `保存 ${doc.fileName} 失败`);
          }
        })
      );
      const failed = results.filter(
        (r): r is PromiseRejectedResult => r.status === "rejected"
      );
      if (failed.length > 0) {
        const reasons = failed
          .map((r) => r.reason?.message || "未知错误")
          .join("; ");
        toast.error(`文档保存失败: ${reasons}`);
      }
    };

    if (isEditing) {
      if (isTeamMode) {
        updateTeamSkill.mutate(
          { teamId, skillId: initialData.id, body },
          { onSuccess: onDone, onError: onFail }
        );
      } else {
        updateSkill.mutate(
          { id: initialData.id, body },
          { onSuccess: onDone, onError: onFail }
        );
      }
    } else {
      if (isTeamMode) {
        createTeamSkill.mutate(
          { teamId, body },
          {
            onSuccess: async (created) => {
              await linkDocuments(created.id);
              onDone();
            },
            onError: onFail,
          }
        );
      } else {
        createSkill.mutate(body, {
          onSuccess: async (created) => {
            await linkDocuments(created.id);
            onDone();
          },
          onError: onFail,
        });
      }
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <Card>
        <CardHeader>
          <div className="grid grid-cols-3 items-center">
            <CardTitle>{isEditing ? "编辑技能" : "创建新技能"}</CardTitle>
            <div className="flex justify-center">
              <div className="flex gap-1 rounded-md border p-0.5">
                <Button
                  type="button"
                  variant={mode === "structured" ? "default" : "ghost"}
                  size="sm"
                  onClick={() =>
                    mode === "raw" ? switchToStructured() : undefined
                  }
                >
                  结构化
                </Button>
                <Button
                  type="button"
                  variant={mode === "raw" ? "default" : "ghost"}
                  size="sm"
                  onClick={() =>
                    mode === "structured" ? switchToRaw() : undefined
                  }
                >
                  SKILL.md
                </Button>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              {onAiOptimize && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onAiOptimize}
                >
                  AI 优化
                </Button>
              )}
              <Button type="submit" size="sm" disabled={loading}>
                {loading
                  ? "保存中..."
                  : isEditing
                    ? "保存"
                    : "创建技能"}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {mode === "structured" ? (
            <>
              <div className="space-y-2">
                <Label htmlFor="name">名称</Label>
                <Input
                  id="name"
                  placeholder="例如：Python 辅导老师"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="category">分类</Label>
                <Input
                  id="category"
                  list="category-suggestions"
                  placeholder="选择或输入自定义分类"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                />
                <datalist id="category-suggestions">
                  {SKILL_CATEGORIES.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">描述</Label>
                <Input
                  id="description"
                  placeholder="简短描述这个技能的用途"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="systemPrompt">系统提示词</Label>
                <Textarea
                  id="systemPrompt"
                  placeholder="你是一位专业的 Python 辅导老师..."
                  value={systemPrompt}
                  onChange={(e) => setSystemPrompt(e.target.value)}
                  rows={8}
                  required
                />
              </div>


            </>
          ) : (
            <div className="space-y-2">
              <Label htmlFor="rawContent">SKILL.md</Label>
              <Textarea
                id="rawContent"
                value={rawContent}
                onChange={(e) => setRawContent(e.target.value)}
                rows={20}
                className="font-mono text-sm"
                placeholder={`---\nname: My Skill\ndescription: A helpful assistant\n---\n\nYou are a helpful assistant...`}
              />
            </div>
          )}

        </CardContent>
      </Card>
      {children}
    </form>
  );
}
