export const dynamic = "force-dynamic";

import Link from "next/link";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { mcpServers } from "@/lib/db/schema";
import { eq, desc, and, isNull } from "drizzle-orm";
import { Button } from "@/components/ui/button";
import { McpServersList } from "@/components/mcp/mcp-servers-list";

export default async function McpPage() {
  const user = await getUser();
  if (!user) return null;

  const servers = await db
    .select()
    .from(mcpServers)
    .where(and(eq(mcpServers.userId, user.id), isNull(mcpServers.teamId)))
    .orderBy(desc(mcpServers.createdAt));

  const serialized = servers.map((s) => ({
    ...s,
    createdAt: s.createdAt.toISOString(),
  }));

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">我的MCP服务器</h1>
            <p className="text-muted-foreground">
              管理你的 MCP 服务器，对话时自动加载已启用的工具
            </p>
          </div>
          <Button asChild>
            <Link href="/console/mcp/new">添加服务器</Link>
          </Button>
        </div>

        <McpServersList initialData={serialized} />
      </div>
    </div>
  );
}
