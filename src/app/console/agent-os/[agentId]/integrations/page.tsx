export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { AgentIntegrationsPanel } from "@/components/agent-os-console/agent-integrations-panel";
import { getUser } from "@/lib/auth-server";
import { listAgentIntegrations } from "@/lib/agent-os-management-application";
import {
  createDrizzleAgentApiKeyAdapter,
  createDrizzleAgentOsManagementQueryAdapter,
} from "@/lib/agent-os-adapters/persistence/drizzle";

export default async function AgentIntegrationsPage({
  params,
}: {
  params: Promise<{ agentId: string }>;
}) {
  const user = await getUser();
  if (!user) {
    redirect("/auth/login");
  }

  const { agentId } = await params;
  const page = await listAgentIntegrations(
    { agentId },
    { userId: user.id },
    {
      query: createDrizzleAgentOsManagementQueryAdapter(),
      authorization: createDrizzleAgentApiKeyAdapter(),
    }
  );

  return <AgentIntegrationsPanel page={page} />;
}
