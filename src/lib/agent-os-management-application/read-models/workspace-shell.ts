export type AgentWorkspaceShellReadModel = {
  agent: {
    id: string;
    name: string;
    summary: string | null;
    status: string;
  };
  navigation: {
    contacts: boolean;
    tasks: boolean;
    runs: boolean;
    integrations: boolean;
    apiKeys: boolean;
    settings: boolean;
  };
  capabilities: {
    canEdit: boolean;
    canManageApiKeys: boolean;
  };
};

export function createAgentWorkspaceShellNavigation() {
  return {
    contacts: true,
    tasks: true,
    runs: true,
    integrations: true,
    apiKeys: true,
    settings: true,
  } satisfies AgentWorkspaceShellReadModel["navigation"];
}
