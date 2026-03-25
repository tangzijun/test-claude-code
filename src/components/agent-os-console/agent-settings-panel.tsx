import type { AgentSettingsReadModel } from "@/lib/agent-os-management-application/read-models/settings";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

export function AgentSettingsPanel({
  settings,
}: {
  settings: AgentSettingsReadModel;
}) {
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Basic</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div>名称：{settings.name}</div>
          <div>状态：{settings.status}</div>
          <div>{settings.summary ?? "暂无摘要"}</div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Persona</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div>身份：{settings.persona.identity}</div>
          <Separator />
          <div>职责：{settings.persona.responsibilities.join(" / ") || "暂无"}</div>
          <div>规则：{settings.persona.rulesSummary ?? "暂无规则摘要"}</div>
        </CardContent>
      </Card>
    </div>
  );
}
