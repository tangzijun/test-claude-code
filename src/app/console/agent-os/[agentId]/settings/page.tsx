export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { AgentSettingsPanel } from "@/components/agent-os-console/agent-settings-panel";
import { getUser } from "@/lib/auth-server";
import { getAgentSettings } from "@/lib/agent-os-management-application";
import {
  createDrizzleAgentApiKeyAdapter,
  createDrizzleAgentOsManagementQueryAdapter,
} from "@/lib/agent-os-adapters/persistence/drizzle";

export default async function AgentSettingsPage({
  params,
}: {
  params: Promise<{ agentId: string }>;
}) {
  const user = await getUser();
  if (!user) {
    redirect("/auth/login");
  }

  const { agentId } = await params;
  const settings = await getAgentSettings(
    { agentId },
    { userId: user.id },
    {
      query: createDrizzleAgentOsManagementQueryAdapter(),
      authorization: createDrizzleAgentApiKeyAdapter(),
    }
  );

  if (!settings) {
    redirect("/console/agent-os");
  }

  return <AgentSettingsPanel settings={settings} />;
}
