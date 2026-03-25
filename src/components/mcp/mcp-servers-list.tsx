"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { McpServerCard } from "@/components/mcp/mcp-server-card";
import { useMcpServers, type McpServer } from "@/hooks/use-mcp-servers";

interface McpServersListProps {
  initialData: McpServer[];
}

export function McpServersList({ initialData }: McpServersListProps) {
  const { data: servers = [] } = useMcpServers(initialData);

  if (servers.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed p-12 text-center">
        <h3 className="text-lg font-semibold">还没有 MCP 服务器</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          添加你的第一个 MCP 服务器以在对话中使用其工具
        </p>
        <Button asChild className="mt-4">
          <Link href="/console/mcp/new">添加第一个服务器</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {servers.map((server) => (
        <McpServerCard key={server.id} server={server} />
      ))}
    </div>
  );
}
