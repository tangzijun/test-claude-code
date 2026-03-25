import type { AgentApiKeysPageReadModel } from "@/lib/agent-os-management-application/read-models/api-keys";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatAgentOsDateTime } from "./formatters";

export function AgentApiKeysPanel({
  page,
}: {
  page: AgentApiKeysPageReadModel;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>API Keys</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {page.items.map((item) => (
          <div key={item.id} className="rounded-lg border p-4 text-sm">
            <div className="font-medium">{item.name}</div>
            <div className="text-muted-foreground mt-1">
              前缀：{item.keyPrefix} / 状态：{item.status}
            </div>
            <div className="text-muted-foreground mt-1">
              最近使用：{formatAgentOsDateTime(item.lastUsedAt)}
            </div>
            <div className="text-muted-foreground mt-1">
              创建时间：{formatAgentOsDateTime(item.createdAt)}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
