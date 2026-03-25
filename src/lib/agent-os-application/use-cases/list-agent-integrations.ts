import type {
  AgentOsManagedIntegrationRecord,
  AgentOsManagedIntegrationsPort,
} from "@/lib/agent-os-application/ports/agent-os-managed-integrations-port";

export type ListAgentIntegrationsInput = {
  agentId: string;
};

export type ListAgentIntegrationsResult = {
  integrations: AgentOsManagedIntegrationRecord[];
};

export type ListAgentIntegrationsDeps = {
  managedIntegrations: AgentOsManagedIntegrationsPort;
};

export async function listAgentIntegrations(
  input: ListAgentIntegrationsInput,
  deps: ListAgentIntegrationsDeps
): Promise<ListAgentIntegrationsResult> {
  const integrations = await deps.managedIntegrations.listAgentIntegrations({
    agentId: input.agentId,
  });

  return { integrations };
}
