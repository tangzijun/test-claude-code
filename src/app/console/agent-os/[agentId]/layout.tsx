export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { AgentWorkspaceShell } from "@/components/agent-os-console/agent-workspace-shell";
import { getUser } from "@/lib/auth-server";
import { getAgentWorkspaceShell } from "@/lib/agent-os-management-application";
import {
  createDrizzleAgentApiKeyAdapter,
  createDrizzleAgentOsManagementQueryAdapter,
} from "@/lib/agent-os-adapters/persistence/drizzle";

type LayoutProps = {
  params: Promise<{ agentId: string }>;
  children: React.ReactNode;
};

export default async function AgentWorkspaceLayout({
  params,
  children,
}: LayoutProps) {
  const user = await getUser();
  if (!user) {
    redirect("/auth/login");
  }

  const { agentId } = await params;
  const query = createDrizzleAgentOsManagementQueryAdapter();
  const authorization = createDrizzleAgentApiKeyAdapter();

  const shell = await getAgentWorkspaceShell(
    { agentId },
    { userId: user.id },
    { query, authorization }
  );

  if (!shell) {
    redirect("/console/agent-os");
  }

  return <AgentWorkspaceShell shell={shell}>{children}</AgentWorkspaceShell>;
}
