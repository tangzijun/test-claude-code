"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import {
  useToggleMcpServer,
  useDeleteMcpServer,
} from "@/hooks/use-mcp-servers";

type McpConfig = {
  type: "sse" | "http";
  url: string;
};

interface McpServerCardProps {
  server: {
    id: string;
    name: string;
    config: unknown;
    enabled: boolean;
  };
}

export function McpServerCard({ server }: McpServerCardProps) {
  const router = useRouter();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const toggleMutation = useToggleMcpServer();
  const deleteMutation = useDeleteMcpServer();

  const cfg = server.config as McpConfig;

  const handleToggle = (checked: boolean) => {
    toggleMutation.mutate(
      { id: server.id, enabled: checked },
      {
        onSuccess: () => toast.success(checked ? "已启用" : "已禁用"),
        onError: () => toast.error("切换状态失败"),
      }
    );
  };

  const handleDelete = () => {
    deleteMutation.mutate(server.id, {
      onSuccess: () => {
        toast.success("MCP 服务器已删除");
        setDeleteOpen(false);
      },
      onError: () => toast.error("删除 MCP 服务器失败"),
    });
  };

  return (
    <div
      className="flex items-center justify-between rounded-lg border p-4 cursor-pointer hover:bg-accent/50 transition-colors"
      onClick={() => router.push(`/console/mcp/${server.id}`)}
    >
      <div className="flex items-center gap-4 min-w-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-medium truncate">{server.name}</span>
            <Badge variant="secondary" className="text-xs shrink-0 font-mono">
              {cfg.type}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground truncate mt-0.5">
            {cfg.url}
          </p>
        </div>
      </div>
      <div
        className="flex items-center gap-3 shrink-0 ml-4"
        onClick={(e) => e.stopPropagation()}
      >
        {toggleMutation.isPending ? (
          <Loader2Icon className="h-4 w-4 animate-spin text-muted-foreground" />
        ) : (
          <Switch checked={server.enabled} onCheckedChange={handleToggle} />
        )}
        <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
          <DialogTrigger asChild>
            <Button size="sm" variant="ghost" className="text-destructive">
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
              <DialogTitle>删除 MCP 服务器</DialogTitle>
              <DialogDescription>
                确定要删除「{server.name}」吗？该操作不可撤销。
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setDeleteOpen(false)}
              >
                取消
              </Button>
              <Button
                variant="destructive"
                onClick={handleDelete}
                disabled={deleteMutation.isPending}
              >
                {deleteMutation.isPending ? "删除中..." : "删除"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
