import type { AgentRunsPageReadModel } from "@/lib/agent-os-management-application/read-models/runs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatAgentOsDateTime } from "./formatters";

export function AgentRunsPanel({
  page,
}: {
  page: AgentRunsPageReadModel;
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)]">
      <Card>
        <CardHeader>
          <CardTitle>Runs</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {page.items.map((item) => (
            <div key={item.id} className="rounded-lg border p-4">
              <div className="font-medium">{item.id}</div>
              <div className="text-muted-foreground mt-2 text-sm">
                状态：{item.status} / truth：{item.truthState}
              </div>
              <div className="text-muted-foreground mt-1 text-sm">
                联系人：{item.contactName ?? "暂无"} / 任务：{item.taskTitle ?? "暂无"}
              </div>
              <div className="text-muted-foreground mt-2 text-xs">
                时间：{formatAgentOsDateTime(item.createdAt)}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Selected Run</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {page.selected ? (
            <>
              <div>Truth: {page.selected.outcome.truthState}</div>
              <div>Reason: {page.selected.outcome.reasonCode ?? "暂无"}</div>
              <div>Summary: {page.selected.outcome.summary ?? "暂无"}</div>
              <div>Execution: {page.selected.execution.status}</div>
              <div>Audit events: {page.selected.audit.events.length}</div>
            </>
          ) : (
            <div className="text-muted-foreground">从左侧选择一条 run 查看详情</div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
