import type { AgentOsManagementListPageInfo } from "../contracts/common";

export type AgentIntegrationListItemReadModel = {
  id: string;
  integrationKey: string;
  status: string;
  installationState: string;
  healthState: string;
};

export type AgentIntegrationDetailsReadModel = {
  id: string;
  integrationKey: string;
  status: string;
  installationState: string;
  healthState: string;
  tools: Array<{
    id: string;
    toolKey: string;
    toolName: string;
    status?: string;
  }>;
};

export type AgentIntegrationsPageReadModel = {
  items: AgentIntegrationListItemReadModel[];
  selected: AgentIntegrationDetailsReadModel | null;
  pageInfo: AgentOsManagementListPageInfo;
};
