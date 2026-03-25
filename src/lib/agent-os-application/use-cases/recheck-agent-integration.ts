import type { AgentOsManagedIntegrationsPort } from "@/lib/agent-os-application/ports/agent-os-managed-integrations-port";

export type RecheckAgentIntegrationInput = {
  agentId: string;
  integrationId: string;
};

export type RecheckAgentIntegrationResult = {
  integrationId: string;
  installationState: string;
  healthState: string;
};

export type RecheckAgentIntegrationDeps = {
  managedIntegrations: AgentOsManagedIntegrationsPort;
};

export async function recheckAgentIntegration(
  input: RecheckAgentIntegrationInput,
  deps: RecheckAgentIntegrationDeps
): Promise<RecheckAgentIntegrationResult> {
  return deps.managedIntegrations.recheckAgentIntegration({
    agentId: input.agentId,
    integrationId: input.integrationId,
  });
}
