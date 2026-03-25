import type { AgentOsManagedIntegrationsPort } from "@/lib/agent-os-application/ports/agent-os-managed-integrations-port";

export type UpdateAgentToolBindingInput = {
  agentId: string;
  integrationId: string;
  integrationToolId: string;
  status: string;
  executionPolicy: string;
  triggerPolicy: string;
  createdBy: string | null;
};

export type UpdateAgentToolBindingResult = {
  bindingId: string;
};

export type UpdateAgentToolBindingDeps = {
  managedIntegrations: AgentOsManagedIntegrationsPort;
};

export async function updateAgentToolBinding(
  input: UpdateAgentToolBindingInput,
  deps: UpdateAgentToolBindingDeps
): Promise<UpdateAgentToolBindingResult> {
  return deps.managedIntegrations.updateAgentToolBinding({
    agentId: input.agentId,
    integrationId: input.integrationId,
    integrationToolId: input.integrationToolId,
    status: input.status,
    executionPolicy: input.executionPolicy,
    triggerPolicy: input.triggerPolicy,
    createdBy: input.createdBy,
  });
}
