"use client";

import { useRouter } from "next/navigation";
import { useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { toast } from "sonner";
import { parseSkillMd, serializeSkillMd } from "@/lib/skills/parser";

const MODELS = [
  { value: "anthropic/claude-sonnet-4-5", label: "Claude Sonnet 4.5" },
  { value: "anthropic/claude-haiku-4-5", label: "Claude Haiku 4.5" },
  { value: "openai/gpt-4o", label: "GPT-4o" },
  { value: "openai/gpt-4o-mini", label: "GPT-4o Mini" },
];

type EditMode = "structured" | "raw";

interface SkillFormProps {
  initialData?: {
    id: string;
    name: string;
    description: string | null;
    systemPrompt: string | null;
    model: string;
    temperature: number;
  };
  initialRawContent?: string | null;
  pendingFiles?: File[];
  children?: React.ReactNode;
}

export function SkillForm({ initialData, initialRawContent, pendingFiles, children }: SkillFormProps) {
  const router = useRouter();
  const isEditing = !!initialData;
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<EditMode>("structured");
  const [name, setName] = useState(initialData?.name || "");
  const [description, setDescription] = useState(
    initialData?.description || ""
  );
  const [systemPrompt, setSystemPrompt] = useState(
    initialData?.systemPrompt || ""
  );
  const [model, setModel] = useState(
    initialData?.model || "anthropic/claude-sonnet-4-5"
  );
  const [temperature, setTemperature] = useState(
    initialData?.temperature ?? 0.7
  );

  const DEFAULT_SKILL_MD = `---
name: ""
description: ""
model: anthropic/claude-sonnet-4-5
---

`;

  const [rawContent, setRawContent] = useState(
    initialRawContent ||
      (initialData
        ? serializeSkillMd(
            {
              name: initialData.name,
              description: initialData.description ?? undefined,
              model: initialData.model,
              temperature: initialData.temperature,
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
        model,
        temperature,
      },
      systemPrompt
    );
    setRawContent(content);
    setMode("raw");
  }, [name, description, model, temperature, systemPrompt]);

  const switchToStructured = useCallback(() => {
    const parsed = parseSkillMd(rawContent);
    setName(parsed.metadata.name);
    setDescription(parsed.metadata.description || "");
    setSystemPrompt(parsed.instructions);
    setModel(parsed.metadata.model || "anthropic/claude-sonnet-4-5");
    setTemperature(parsed.metadata.temperature ?? 0.7);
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
    try {
      const url = isEditing
        ? `/api/skills/${initialData.id}`
        : "/api/skills";
      const method = isEditing ? "PUT" : "POST";

      let body: Record<string, unknown>;
      if (mode === "raw") {
        body = { rawSkillMd: rawContent };
      } else {
        body = {
          name: name.trim(),
          description: description.trim() || null,
          systemPrompt: systemPrompt.trim(),
          model,
          temperature,
        };
      }

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) throw new Error("Failed to save");

      const created = !isEditing ? await res.json() : null;

      if (created && pendingFiles && pendingFiles.length > 0) {
        const results = await Promise.allSettled(
          pendingFiles.map(async (file) => {
            const formData = new FormData();
            formData.append("file", file);
            formData.append("skillId", created.id);
            const uploadRes = await fetch("/api/documents/upload", {
              method: "POST",
              body: formData,
            });
            if (!uploadRes.ok) {
              const err = await uploadRes.json().catch(() => ({}));
              throw new Error(err.error || `上传 ${file.name} 失败`);
            }
          })
        );
        const failed = results.filter((r): r is PromiseRejectedResult => r.status === "rejected");
        if (failed.length > 0) {
          const reasons = failed.map((r) => r.reason?.message || "未知错误").join("; ");
          toast.error(`文档上传失败: ${reasons}`);
        }
      }

      toast.success(isEditing ? "技能已更新" : "技能已创建");
      router.push("/dashboard");
      router.refresh();
    } catch {
      toast.error("保存技能失败");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>{isEditing ? "编辑技能" : "创建新技能"}</CardTitle>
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

              <div className="space-y-2">
                <Label htmlFor="model">模型</Label>
                <Select value={model} onValueChange={setModel}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MODELS.map((m) => (
                      <SelectItem key={m.value} value={m.value}>
                        {m.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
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
                placeholder={`---\nname: My Skill\ndescription: A helpful assistant\nmodel: anthropic/claude-sonnet-4-5\ntemperature: 0.7\n---\n\nYou are a helpful assistant...`}
              />
            </div>
          )}

        </CardContent>
      </Card>
      {children}
      <div className="flex gap-2">
        <Button type="submit" disabled={loading}>
          {loading
            ? "保存中..."
            : isEditing
              ? "更新技能"
              : "创建技能"}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => router.back()}
        >
          取消
        </Button>
      </div>
    </form>
  );
}
