export type AgentSettingsReadModel = {
  agentId: string;
  name: string;
  summary: string | null;
  status: string;
  persona: {
    identity: string;
    responsibilities: string[];
    rulesSummary: string | null;
  };
};
