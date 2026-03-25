"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { zhCN } from "date-fns/locale";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  useSkillVersions,
  useSkillVersion,
  useRestoreVersion,
} from "@/hooks/use-skill-versions";

interface VersionHistoryProps {
  skillId: string;
  children: React.ReactNode;
}

export function VersionHistory({ skillId, children }: VersionHistoryProps) {
  const [open, setOpen] = useState(false);
  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(
    null
  );

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>{children}</SheetTrigger>
      <SheetContent className="w-[400px] sm:w-[540px] overflow-y-auto">
        {selectedVersionId ? (
          <VersionDetail
            skillId={skillId}
            versionId={selectedVersionId}
            onBack={() => setSelectedVersionId(null)}
            onRestored={() => setOpen(false)}
          />
        ) : (
          <VersionList
            skillId={skillId}
            onSelect={(id) => setSelectedVersionId(id)}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

function VersionList({
  skillId,
  onSelect,
}: {
  skillId: string;
  onSelect: (versionId: string) => void;
}) {
  const { data: versions, isLoading } = useSkillVersions(skillId);

  return (
    <>
      <SheetHeader>
        <SheetTitle>版本历史</SheetTitle>
      </SheetHeader>
      <div className="mt-4 space-y-2 px-2">
        {isLoading && (
          <p className="text-sm text-muted-foreground">加载中...</p>
        )}
        {!isLoading && (!versions || versions.length === 0) && (
          <p className="text-sm text-muted-foreground">暂无版本记录</p>
        )}
        {versions?.map((v) => (
          <div
            key={v.id}
            className="flex items-center justify-between rounded-lg border p-3"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-xs font-medium">
                  v{v.version}
                </span>
                <span className="truncate text-sm font-medium">{v.name}</span>
                {v.isCurrent && (
                  <span className="shrink-0 rounded bg-primary/10 text-primary px-1.5 py-0.5 text-xs">
                    当前
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {v.createdByName && <span>{v.createdByName} · </span>}
                {format(new Date(v.createdAt), "yyyy-MM-dd HH:mm", {
                  locale: zhCN,
                })}
              </p>
            </div>
            {!v.isCurrent && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onSelect(v.id)}
              >
                查看
              </Button>
            )}
          </div>
        ))}
      </div>
    </>
  );
}

function VersionDetail({
  skillId,
  versionId,
  onBack,
  onRestored,
}: {
  skillId: string;
  versionId: string;
  onBack: () => void;
  onRestored: () => void;
}) {
  const router = useRouter();
  const { data: version, isLoading } = useSkillVersion(skillId, versionId);
  const restoreMutation = useRestoreVersion();

  const handleRestore = () => {
    restoreMutation.mutate(
      { skillId, versionId },
      {
        onSuccess: () => {
          toast.success("版本已恢复");
          onRestored();
          router.refresh();
        },
        onError: () => {
          toast.error("恢复版本失败");
        },
      }
    );
  };

  if (isLoading || !version) {
    return (
      <>
        <SheetHeader>
          <SheetTitle>版本详情</SheetTitle>
        </SheetHeader>
        <p className="mt-4 text-sm text-muted-foreground">加载中...</p>
      </>
    );
  }

  const content = version.rawSkillMd || version.systemPrompt;

  return (
    <>
      <SheetHeader>
        <SheetTitle className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={onBack}>
            ←
          </Button>
          版本 v{version.version}
        </SheetTitle>
      </SheetHeader>
      <div className="mt-4 space-y-4 px-2">
        <div>
          <label className="text-sm font-medium text-muted-foreground">
            名称
          </label>
          <p className="mt-1 text-sm">{version.name}</p>
        </div>
        {version.category && (
          <div>
            <label className="text-sm font-medium text-muted-foreground">
              分类
            </label>
            <p className="mt-1 text-sm">{version.category}</p>
          </div>
        )}
        {version.description && (
          <div>
            <label className="text-sm font-medium text-muted-foreground">
              描述
            </label>
            <p className="mt-1 text-sm">{version.description}</p>
          </div>
        )}
        {content && (
          <div>
            <label className="text-sm font-medium text-muted-foreground">
              {version.rawSkillMd ? "SKILL.md" : "系统提示词"}
            </label>
            <pre className="mt-1 max-h-[400px] overflow-auto whitespace-pre-wrap rounded-md bg-muted p-3 text-xs">
              {content}
            </pre>
          </div>
        )}
        <div className="text-xs text-muted-foreground">
          保存于{" "}
          {format(new Date(version.createdAt), "yyyy-MM-dd HH:mm:ss", {
            locale: zhCN,
          })}
        </div>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button className="w-full" disabled={restoreMutation.isPending}>
              {restoreMutation.isPending ? "恢复中..." : "恢复此版本"}
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>确认恢复</AlertDialogTitle>
              <AlertDialogDescription>
                确定要恢复到版本 v{version.version} 吗？当前版本将自动保存。
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>取消</AlertDialogCancel>
              <AlertDialogAction onClick={handleRestore}>
                确认恢复
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </>
  );
}
