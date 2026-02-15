"use client";

import { useState } from "react";
import { SkillForm } from "@/components/skills/skill-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { toast } from "sonner";

export default function NewSkillPage() {
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = ["text/plain", "text/markdown", "application/pdf"];
    if (
      !allowedTypes.includes(file.type) &&
      !file.name.endsWith(".md") &&
      !file.name.endsWith(".txt")
    ) {
      toast.error("仅支持 .txt、.md 和 .pdf 格式的文件");
      return;
    }

    setPendingFiles((prev) => [...prev, file]);
    e.target.value = "";
  };

  const removeFile = (index: number) => {
    setPendingFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="mx-auto max-w-2xl">
      <SkillForm pendingFiles={pendingFiles}>
        <Card>
          <CardHeader>
            <CardTitle>知识库文档</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-2">
              <Input
                type="file"
                accept=".txt,.md,.pdf"
                onChange={handleFileSelect}
              />
            </div>
            {pendingFiles.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                暂无文档。上传 .txt、.md 或 .pdf 文件来构建你的知识库。
              </p>
            ) : (
              <div className="space-y-2">
                {pendingFiles.map((file, index) => (
                  <div
                    key={`${file.name}-${index}`}
                    className="flex items-center justify-between rounded-lg border p-3"
                  >
                    <div>
                      <p className="text-sm font-medium">{file.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatSize(file.size)}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="text-destructive"
                      onClick={() => removeFile(index)}
                    >
                      移除
                    </Button>
                  </div>
                ))}
                <p className="text-xs text-muted-foreground">
                  文档将在创建技能时一并上传
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </SkillForm>
    </div>
  );
}
