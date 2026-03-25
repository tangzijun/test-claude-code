export type AgentOsManagementAuthorizationPort = {
  canManageAgent(input: { agentId: string; userId: string }): Promise<boolean>;
};
