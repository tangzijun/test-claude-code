import Link from "next/link";
import type { ReactNode } from "react";
import type { AgentWorkspaceShellReadModel } from "@/lib/agent-os-management-application";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

const navItems = [
  { key: "contacts", label: "Contacts", href: "contacts" },
  { key: "tasks", label: "Tasks", href: "tasks" },
  { key: "runs", label: "Runs", href: "runs" },
  { key: "integrations", label: "Integrations", href: "integrations" },
  { key: "apiKeys", label: "API Keys", href: "api-keys" },
  { key: "settings", label: "Settings", href: "settings" },
] as const;

export function AgentWorkspaceShell({
  shell,
  children,
}: {
  shell: AgentWorkspaceShellReadModel;
  children: ReactNode;
}) {
  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold">{shell.agent.name}</h1>
            <Badge variant="secondary">{shell.agent.status}</Badge>
          </div>
          <p className="text-muted-foreground text-sm">
            {shell.agent.summary ?? "暂无 Agent 简介"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={shell.capabilities.canEdit ? "default" : "outline"}>
            {shell.capabilities.canEdit ? "可编辑" : "只读"}
          </Badge>
          <Badge
            variant={shell.capabilities.canManageApiKeys ? "default" : "outline"}
          >
            {shell.capabilities.canManageApiKeys ? "可管理 Key" : "Key 受限"}
          </Badge>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Workspace</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {navItems
              .filter((item) => shell.navigation[item.key])
              .map((item) => (
                <Button key={item.key} asChild variant="outline" size="sm">
                  <Link href={`/console/agent-os/${shell.agent.id}/${item.href}`}>
                    {item.label}
                  </Link>
                </Button>
              ))}
          </div>
          <Separator />
          {children}
        </CardContent>
      </Card>
    </div>
  );
}
