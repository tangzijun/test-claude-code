export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { AgentContactsPanel } from "@/components/agent-os-console/agent-contacts-panel";
import { getUser } from "@/lib/auth-server";
import { listAgentContacts } from "@/lib/agent-os-management-application";
import {
  createDrizzleAgentApiKeyAdapter,
  createDrizzleAgentOsManagementQueryAdapter,
} from "@/lib/agent-os-adapters/persistence/drizzle";

export default async function AgentContactsPage({
  params,
}: {
  params: Promise<{ agentId: string }>;
}) {
  const user = await getUser();
  if (!user) {
    redirect("/auth/login");
  }

  const { agentId } = await params;
  const page = await listAgentContacts(
    { agentId },
    { userId: user.id },
    {
      query: createDrizzleAgentOsManagementQueryAdapter(),
      authorization: createDrizzleAgentApiKeyAdapter(),
    }
  );

  return <AgentContactsPanel page={page} />;
}
