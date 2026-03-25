export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { AgentApiKeysPanel } from "@/components/agent-os-console/agent-api-keys-panel";
import { getUser } from "@/lib/auth-server";
import { listAgentApiKeys } from "@/lib/agent-os-management-application";
import {
  createDrizzleAgentApiKeyAdapter,
  createDrizzleAgentOsManagementQueryAdapter,
} from "@/lib/agent-os-adapters/persistence/drizzle";

export default async function AgentApiKeysPage({
  params,
}: {
  params: Promise<{ agentId: string }>;
}) {
  const user = await getUser();
  if (!user) {
    redirect("/auth/login");
  }

  const { agentId } = await params;
  const page = await listAgentApiKeys(
    { agentId },
    { userId: user.id },
    {
      query: createDrizzleAgentOsManagementQueryAdapter(),
      authorization: createDrizzleAgentApiKeyAdapter(),
    }
  );

  return <AgentApiKeysPanel page={page} />;
}
