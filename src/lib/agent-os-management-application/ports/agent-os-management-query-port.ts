import type { AgentSummaryCardReadModel } from "../read-models/agent-list";
import type { AgentApiKeysPageReadModel } from "../read-models/api-keys";
import type { AgentContactsPageReadModel } from "../read-models/contacts";
import type { AgentIntegrationsPageReadModel } from "../read-models/integrations";
import type { AgentRunsPageReadModel, AgentRunDetailsReadModel } from "../read-models/runs";
import type { AgentSettingsReadModel } from "../read-models/settings";
import type { AgentTasksPageReadModel } from "../read-models/tasks";
import type { AgentWorkspaceShellReadModel } from "../read-models/workspace-shell";

export type AgentOsManagementQueryPort = {
  listManageableAgents(input: {
    userId: string;
  }): Promise<AgentSummaryCardReadModel[]>;
  getAgentWorkspaceShell(input: {
    agentId: string;
    userId: string;
  }): Promise<AgentWorkspaceShellReadModel | null>;
  listAgentContacts(input: {
    agentId: string;
    userId: string;
  }): Promise<AgentContactsPageReadModel>;
  listAgentTasks(input: {
    agentId: string;
    userId: string;
  }): Promise<AgentTasksPageReadModel>;
  listAgentRuns(input: {
    agentId: string;
    userId: string;
  }): Promise<AgentRunsPageReadModel>;
  getAgentRunDetails(input: {
    agentId: string;
    runId: string;
    userId: string;
  }): Promise<AgentRunDetailsReadModel | null>;
  listAgentIntegrations(input: {
    agentId: string;
    userId: string;
  }): Promise<AgentIntegrationsPageReadModel>;
  listAgentApiKeys(input: {
    agentId: string;
    userId: string;
  }): Promise<AgentApiKeysPageReadModel>;
  getAgentSettings(input: {
    agentId: string;
    userId: string;
  }): Promise<AgentSettingsReadModel | null>;
};
