"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  useTeamMcpServers,
  useToggleTeamMcpServer,
  useDeleteTeamMcpServer,
} from "@/hooks/use-team-mcp-servers";
import { useTeam } from "@/hooks/use-teams";

export default function OrgMcpPage() {
  const { id: teamId } = useParams<{ id: string }>();
  const { data: team } = useTeam(teamId);
  const isManager = team?.currentUserRole === "owner" || team?.currentUserRole === "admin";
  const { data: servers = [], isLoading } = useTeamMcpServers(teamId);
  const toggleMutation = useToggleTeamMcpServer();
  const deleteMutation = useDeleteTeamMcpServer();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12 text-muted-foreground">
        加载中...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">MCP 服务器</h2>
          <p className="text-sm text-muted-foreground">
            团队成员共享的 MCP 服务器，对话时自动加载
          </p>
        </div>
        {isManager && (
          <Button asChild>
            <Link href={`/console/teams/${teamId}/mcp/new`}>添加服务器</Link>
          </Button>
        )}
      </div>

      {servers.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center">
          <p className="text-muted-foreground">
            还没有 MCP 服务器。
            {isManager && (
              <Link
                href={`/console/teams/${teamId}/mcp/new`}
                className="text-primary hover:underline ml-1"
              >
                添加第一个
              </Link>
            )}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {servers.map((server) => (
            <div
              key={server.id}
              className="flex items-center justify-between rounded-lg border p-4"
            >
              {isManager ? (
                <Link
                  href={`/console/teams/${teamId}/mcp/${server.id}`}
                  className="min-w-0 flex-1"
                >
                  <div className="font-medium">{server.name}</div>
                </Link>
              ) : (
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{server.name}</div>
                </div>
              )}
              {isManager && (
                <div className="flex items-center gap-3 shrink-0 ml-4">
                  <Switch
                    checked={server.enabled}
                    onCheckedChange={(enabled) =>
                      toggleMutation.mutate({
                        teamId,
                        serverId: server.id,
                        enabled,
                      })
                    }
                  />
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive"
                    onClick={() =>
                      deleteMutation.mutate({ teamId, serverId: server.id })
                    }
                  >
                    删除
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
