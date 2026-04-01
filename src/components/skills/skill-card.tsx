"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Loader2Icon } from "lucide-react";
import { toast } from "sonner";
import { useState } from "react";
import { format } from "date-fns";
import { zhCN } from "date-fns/locale";
import { useToggleSkill, useDeleteSkill } from "@/hooks/use-skills";
import { AgentBadgeCard } from "@/components/agents/agent-badge-card";
import { cn } from "@/lib/utils";

interface SkillCardProps {
  skill: {
    id: string;
    orgId?: string | null;
    name: string;
    category?: string | null;
    description: string | null;
    enabled: boolean;
    createdAt: string;
    updatedAt?: string;
    docCount?: number;
    versionCount?: number;
    avatarId?: string | null;
    jobTitle?: string | null;
  };
  orgId?: string;
  readOnly?: boolean;
}

export function SkillCard({ skill, orgId, readOnly }: SkillCardProps) {
  const router = useRouter();
  const [deleteOpen, setDeleteOpen] = useState(false);

  const toggleSkill = useToggleSkill();
  const deleteSkill = useDeleteSkill();

  const isTogglePending = toggleSkill.isPending;
  const isDeletePending = deleteSkill.isPending;

  const editPath = orgId
    ? `/orgs/${orgId}/agents/${skill.id}`
    : `/console/skills/${skill.id}`;

  const handleToggle = (checked: boolean) => {
    const callbacks = {
      onSuccess: () => toast.success(checked ? "已启用" : "已禁用"),
      onError: () => toast.error("切换状态失败"),
    };
    toggleSkill.mutate({ id: skill.id, enabled: checked, orgId }, callbacks);
  };

  const handleDelete = () => {
    const callbacks = {
      onSuccess: () => {
        toast.success("Agent 已删除");
        setDeleteOpen(false);
      },
      onError: () => toast.error("删除 Agent 失败"),
    };
    deleteSkill.mutate({ id: skill.id, orgId }, callbacks);
  };

  return (
    <div
      className={cn("h-full w-full", !readOnly && "cursor-pointer")}
      onClick={readOnly ? undefined : () => router.push(editPath)}
    >
      <AgentBadgeCard
        variant="console"
        name={skill.name}
        avatarId={skill.avatarId}
        jobTitle={skill.jobTitle}
        description={skill.description}
        category={skill.category}
        className="h-full w-full transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-[0_16px_36px_rgba(0,0,0,0.12)]"
        meta={(
          <div className="space-y-1">
            <div>{Number(skill.docCount) || 0} 个文档</div>
            {(skill.versionCount ?? 0) > 0 && (
              <div>版本 v{(skill.versionCount ?? 0) + 1}</div>
            )}
            {skill.updatedAt && (
              <div>
                最近修改：{format(new Date(skill.updatedAt), "yyyy年MM月dd日 HH:mm", { locale: zhCN })}
              </div>
            )}
          </div>
        )}
        actions={!readOnly && (
          <div
            className="flex items-center gap-2 px-1 py-1 text-foreground"
            onClick={(e) => e.stopPropagation()}
          >
            {isTogglePending ? (
              <Loader2Icon className="h-4 w-4 animate-spin text-muted-foreground" />
            ) : (
              <Switch checked={skill.enabled} onCheckedChange={handleToggle} />
            )}
            <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
              <DialogTrigger asChild>
                <Button size="sm" variant="ghost" className="h-8 px-2 text-muted-foreground hover:bg-accent hover:text-foreground">
                  <svg
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.5}
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0"
                    />
                  </svg>
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>删除 Agent</DialogTitle>
                  <DialogDescription>
                    确定要删除「{skill.name}
                    」吗？该操作将同时删除所有关联的文档和对话记录。
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setDeleteOpen(false)}>
                    取消
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={handleDelete}
                    disabled={isDeletePending}
                  >
                    {isDeletePending ? "删除中..." : "删除"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        )}
      />
    </div>
  );
}
