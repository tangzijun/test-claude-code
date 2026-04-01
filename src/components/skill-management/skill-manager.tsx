"use client";

import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { format } from "date-fns";

type SkillItem = {
  id: string;
  name: string;
  description: string | null;
  model: string;
  enabled: boolean;
  systemPrompt: string | null;
  createdAt: string;
  updatedAt: string;
  userName: string | null;
  userPhone: string | null;
  orgName: string | null;
  documentCount: number;
};

export function SkillManager() {
  const [skills, setSkills] = useState<SkillItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [detailSkill, setDetailSkill] = useState<SkillItem | null>(null);

  const fetchSkills = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/skills");
      const data = await res.json();
      setSkills(data.list ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSkills();
  }, [fetchSkills]);

  return (
    <div className="space-y-4">
      {loading ? (
        <p className="text-muted-foreground text-sm">加载中...</p>
      ) : skills.length === 0 ? (
        <p className="text-muted-foreground text-sm">暂无 Agent</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="px-4 py-3 text-left font-medium">Agent 名称</th>
                <th className="px-4 py-3 text-left font-medium">描述</th>
                <th className="px-4 py-3 text-left font-medium">状态</th>
                <th className="px-4 py-3 text-left font-medium">归属用户</th>
                <th className="px-4 py-3 text-left font-medium">归属企业</th>
                <th className="px-4 py-3 text-left font-medium">创建时间</th>
                <th className="px-4 py-3 text-left font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {skills.map((skill) => (
                <tr key={skill.id} className="border-b last:border-0">
                  <td className="px-4 py-3 font-medium">{skill.name}</td>
                  <td className="px-4 py-3 text-muted-foreground max-w-48 truncate">
                    {skill.description || "-"}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={skill.enabled ? "default" : "secondary"}>
                      {skill.enabled ? "启用" : "禁用"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {skill.userName || skill.userPhone || "-"}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {skill.orgName || "-"}
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {format(new Date(skill.createdAt), "yyyy-MM-dd HH:mm")}
                  </td>
                  <td className="px-4 py-3">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setDetailSkill(skill)}
                    >
                      查看详情
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Detail Dialog */}
      <Dialog
        open={!!detailSkill}
        onOpenChange={() => setDetailSkill(null)}
      >
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{detailSkill?.name} - 详情</DialogTitle>
          </DialogHeader>
          {detailSkill && (
            <div className="space-y-4 text-sm">
              <Section label="基本信息">
                <InfoRow label="名称" value={detailSkill.name} />
                <InfoRow label="描述" value={detailSkill.description || "-"} />
                <InfoRow
                  label="状态"
                  value={detailSkill.enabled ? "启用" : "禁用"}
                />
                <InfoRow
                  label="创建时间"
                  value={format(
                    new Date(detailSkill.createdAt),
                    "yyyy-MM-dd HH:mm:ss"
                  )}
                />
                <InfoRow
                  label="更新时间"
                  value={format(
                    new Date(detailSkill.updatedAt),
                    "yyyy-MM-dd HH:mm:ss"
                  )}
                />
              </Section>

              <Section label="归属信息">
                <InfoRow
                  label="用户"
                  value={
                    detailSkill.userName || detailSkill.userPhone || "-"
                  }
                />
                <InfoRow label="企业" value={detailSkill.orgName || "-"} />
              </Section>

              <Section label="系统提示词">
                {detailSkill.systemPrompt ? (
                  <div className="max-h-48 overflow-y-auto rounded border bg-muted/30 p-3 text-xs whitespace-pre-wrap">
                    {detailSkill.systemPrompt}
                  </div>
                ) : (
                  <p className="text-muted-foreground">未设置</p>
                )}
              </Section>

              <Section label="关联文档">
                <p>
                  共{" "}
                  <span className="font-medium">
                    {detailSkill.documentCount}
                  </span>{" "}
                  个文档
                </p>
              </Section>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Section({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <h3 className="mb-2 font-medium text-sm border-b pb-1">{label}</h3>
      <div className="space-y-1">{children}</div>
    </div>
  );
}

function InfoRow({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex gap-2">
      <span className="text-muted-foreground w-20 shrink-0">{label}</span>
      <span className={mono ? "font-mono text-xs" : ""}>{value}</span>
    </div>
  );
}
