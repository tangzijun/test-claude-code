export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { AgentRunsPanel } from "@/components/agent-os-console/agent-runs-panel";
import { getUser } from "@/lib/auth-server";
import { listAgentRuns } from "@/lib/agent-os-management-application";
import {
  createDrizzleAgentApiKeyAdapter,
  createDrizzleAgentOsManagementQueryAdapter,
} from "@/lib/agent-os-adapters/persistence/drizzle";

export default async function AgentRunsPage({
  params,
}: {
  params: Promise<{ agentId: string }>;
}) {
  const user = await getUser();
  if (!user) {
    redirect("/auth/login");
  }

  const { agentId } = await params;
  const page = await listAgentRuns(
    { agentId },
    { userId: user.id },
    {
      query: createDrizzleAgentOsManagementQueryAdapter(),
      authorization: createDrizzleAgentApiKeyAdapter(),
    }
  );

  return <AgentRunsPanel page={page} />;
}
