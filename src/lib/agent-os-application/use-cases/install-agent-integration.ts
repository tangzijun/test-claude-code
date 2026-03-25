import type { AgentOsManagedIntegrationsPort } from "@/lib/agent-os-application/ports/agent-os-managed-integrations-port";

export type InstallAgentIntegrationInput = {
  agentId: string;
  integrationKey: string;
  installedBy: string | null;
  config?: Record<string, unknown>;
};

export type InstallAgentIntegrationResult = {
  integrationId: string;
};

export type InstallAgentIntegrationDeps = {
  managedIntegrations: AgentOsManagedIntegrationsPort;
};

export async function installAgentIntegration(
  input: InstallAgentIntegrationInput,
  deps: InstallAgentIntegrationDeps
): Promise<InstallAgentIntegrationResult> {
  return deps.managedIntegrations.installAgentIntegration({
    agentId: input.agentId,
    integrationKey: input.integrationKey,
    installedBy: input.installedBy,
    config: input.config,
  });
}
