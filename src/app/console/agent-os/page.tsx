export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { AgentSummaryCardGrid } from "@/components/agent-os-console/agent-summary-card-grid";
import { getUser } from "@/lib/auth-server";
import { listManageableAgents } from "@/lib/agent-os-management-application";
import { createDrizzleAgentOsManagementQueryAdapter } from "@/lib/agent-os-adapters/persistence/drizzle";

export default async function AgentOsPage() {
  const user = await getUser();
  if (!user) {
    redirect("/auth/login");
  }

  const query = createDrizzleAgentOsManagementQueryAdapter();
  const items = await listManageableAgents(
    { userId: user.id },
    {
      query,
    }
  );

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold">Agent OS</h1>
        <p className="text-muted-foreground">
          选择一个 Agent 进入管理工作台。
        </p>
      </div>
      <AgentSummaryCardGrid items={items} />
    </div>
  );
}
