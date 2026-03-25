export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { AgentTasksPanel } from "@/components/agent-os-console/agent-tasks-panel";
import { getUser } from "@/lib/auth-server";
import { listAgentTasks } from "@/lib/agent-os-management-application";
import {
  createDrizzleAgentApiKeyAdapter,
  createDrizzleAgentOsManagementQueryAdapter,
} from "@/lib/agent-os-adapters/persistence/drizzle";

export default async function AgentTasksPage({
  params,
}: {
  params: Promise<{ agentId: string }>;
}) {
  const user = await getUser();
  if (!user) {
    redirect("/auth/login");
  }

  const { agentId } = await params;
  const page = await listAgentTasks(
    { agentId },
    { userId: user.id },
    {
      query: createDrizzleAgentOsManagementQueryAdapter(),
      authorization: createDrizzleAgentApiKeyAdapter(),
    }
  );

  return <AgentTasksPanel page={page} />;
}
