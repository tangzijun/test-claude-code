import { describe, expect, it, mock } from "bun:test";
import { getAgentSettings } from "./get-agent-settings";

describe("getAgentSettings", () => {
  it("returns the settings model for authorized actors", async () => {
    const query = {
      listManageableAgents: mock(async () => []),
      getAgentWorkspaceShell: mock(async () => null),
      listAgentContacts: mock(async () => ({ items: [], selected: null, pageInfo: { total: 0, limit: 20, offset: 0 } })),
      listAgentTasks: mock(async () => ({ items: [], selected: null, pageInfo: { total: 0, limit: 20, offset: 0 } })),
      listAgentRuns: mock(async () => ({ items: [], selected: null, pageInfo: { total: 0, limit: 20, offset: 0 } })),
      getAgentRunDetails: mock(async () => null),
      listAgentIntegrations: mock(async () => ({ items: [], selected: null, pageInfo: { total: 0, limit: 20, offset: 0 } })),
      listAgentApiKeys: mock(async () => ({ items: [], pageInfo: { total: 0, limit: 20, offset: 0 } })),
      getAgentSettings: mock(async () => ({
        agentId: "agent_1",
        name: "Operations Assistant",
        summary: "Handles daily summaries",
        status: "active",
        persona: {
          identity: "Operations Assistant",
          responsibilities: ["Track updates"],
          rulesSummary: "Be concise.",
        },
      })),
    };
    const authorization = {
      canManageAgent: mock(async () => true),
    };

    const result = await getAgentSettings(
      { agentId: "agent_1" },
      { userId: "user_1" },
      { query, authorization }
    );

    expect(result?.agentId).toBe("agent_1");
    expect(result?.persona.identity).toBe("Operations Assistant");
  });
});
