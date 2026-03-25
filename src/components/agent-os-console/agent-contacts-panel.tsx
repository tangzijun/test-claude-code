import type { AgentContactsPageReadModel } from "@/lib/agent-os-management-application/read-models/contacts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatAgentOsDateTime } from "./formatters";

export function AgentContactsPanel({
  page,
}: {
  page: AgentContactsPageReadModel;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Input placeholder="搜索联系人" />
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)]">
        <Card>
          <CardHeader>
            <CardTitle>Contacts</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {page.items.map((item) => (
              <div key={item.id} className="rounded-lg border p-4">
                <div className="font-medium">{item.name}</div>
                <div className="text-muted-foreground mt-1 text-sm">
                  {item.summary ?? "暂无摘要"}
                </div>
                <div className="text-muted-foreground mt-2 text-xs">
                  最近互动：{formatAgentOsDateTime(item.lastInteractedAt)}
                </div>
                <div className="mt-2 text-sm">
                  {item.lastMessagePreview ?? "暂无最近消息"}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {page.selected ? (
              <>
                <div>
                  <div className="font-medium">{page.selected.name}</div>
                  <div className="text-muted-foreground mt-1">
                    {page.selected.summary ?? "暂无摘要"}
                  </div>
                </div>
                <div>状态：{page.selected.status}</div>
                <div>备注：{page.selected.notes ?? "暂无备注"}</div>
              </>
            ) : (
              <div className="text-muted-foreground">暂无联系人详情</div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
