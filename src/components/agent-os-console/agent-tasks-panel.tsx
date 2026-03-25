import type { AgentTasksPageReadModel } from "@/lib/agent-os-management-application/read-models/tasks";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatAgentOsDateTime } from "./formatters";

export function AgentTasksPanel({
  page,
}: {
  page: AgentTasksPageReadModel;
}) {
  return (
    <div className="space-y-4">
      <Input placeholder="搜索任务" />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)]">
        <Card>
          <CardHeader>
            <CardTitle>Tasks</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {page.items.map((item) => (
              <div key={item.id} className="rounded-lg border p-4">
                <div className="font-medium">{item.title}</div>
                <div className="text-muted-foreground mt-1 text-sm">
                  状态：{item.status}
                </div>
                <div className="text-muted-foreground mt-1 text-sm">
                  联系人：{item.targetContactName ?? "未绑定"}
                </div>
                <div className="text-muted-foreground mt-2 text-xs">
                  最近执行：{formatAgentOsDateTime(item.lastRunAt)}
                </div>
                <div className="mt-2 text-sm">
                  {item.lastRunSummary ?? "暂无最近执行摘要"}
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
                <div className="font-medium">{page.selected.title}</div>
                <div>状态：{page.selected.status}</div>
                <div>联系人：{page.selected.targetContactName ?? "未绑定"}</div>
                <div>{page.selected.description ?? "暂无任务描述"}</div>
              </>
            ) : (
              <div className="text-muted-foreground">暂无任务详情</div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
