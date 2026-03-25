import type { AgentIntegrationsPageReadModel } from "@/lib/agent-os-management-application/read-models/integrations";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function AgentIntegrationsPanel({
  page,
}: {
  page: AgentIntegrationsPageReadModel;
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)]">
      <Card>
        <CardHeader>
          <CardTitle>Installed Integrations</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {page.items.map((item) => (
            <div key={item.id} className="rounded-lg border p-4 text-sm">
              <div className="font-medium">{item.integrationKey}</div>
              <div className="text-muted-foreground mt-1">
                状态：{item.status} / 安装：{item.installationState}
              </div>
              <div className="text-muted-foreground mt-1">
                健康：{item.healthState}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Tools & Bindings</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {page.selected ? (
            <>
              <div className="font-medium">{page.selected.integrationKey}</div>
              <div>工具数量：{page.selected.tools.length}</div>
            </>
          ) : (
            <div className="text-muted-foreground">暂无集成详情</div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
