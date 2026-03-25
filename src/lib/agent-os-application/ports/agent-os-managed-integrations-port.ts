export type AgentOsManagedIntegrationToolRecord = {
  id: string;
  toolKey: string;
  toolName: string;
  status?: string;
};

export type AgentOsManagedIntegrationRecord = {
  id: string;
  integrationKey: string;
  status: string;
  installationState: string;
  healthState: string;
  tools: AgentOsManagedIntegrationToolRecord[];
};

export type AgentOsManagedIntegrationsPort = {
  listAgentIntegrations(input: {
    agentId: string;
  }): Promise<AgentOsManagedIntegrationRecord[]>;
  installAgentIntegration(input: {
    agentId: string;
    integrationKey: string;
    installedBy: string | null;
    config?: Record<string, unknown>;
  }): Promise<{ integrationId: string }>;
  recheckAgentIntegration(input: {
    agentId: string;
    integrationId: string;
  }): Promise<{
    integrationId: string;
    installationState: string;
    healthState: string;
  }>;
  updateAgentToolBinding(input: {
    agentId: string;
    integrationId: string;
    integrationToolId: string;
    status: string;
    executionPolicy: string;
    triggerPolicy: string;
    createdBy: string | null;
  }): Promise<{ bindingId: string }>;
};
