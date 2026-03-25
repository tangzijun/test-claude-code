import { describe, expect, it, mock } from "bun:test";
import { listAgentIntegrations } from "./list-agent-integrations";

describe("listAgentIntegrations", () => {
  it("returns the integrations page model for authorized actors", async () => {
    const query = {
      listManageableAgents: mock(async () => []),
      getAgentWorkspaceShell: mock(async () => null),
      listAgentContacts: mock(async () => ({ items: [], selected: null, pageInfo: { total: 0, limit: 20, offset: 0 } })),
      listAgentTasks: mock(async () => ({ items: [], selected: null, pageInfo: { total: 0, limit: 20, offset: 0 } })),
      listAgentRuns: mock(async () => ({ items: [], selected: null, pageInfo: { total: 0, limit: 20, offset: 0 } })),
      getAgentRunDetails: mock(async () => null),
      listAgentIntegrations: mock(async () => ({
        items: [
          {
            id: "integration_1",
            integrationKey: "slack",
            status: "active",
            installationState: "ready",
            healthState: "ok",
          },
        ],
        selected: null,
        pageInfo: { total: 1, limit: 20, offset: 0 },
      })),
      listAgentApiKeys: mock(async () => ({ items: [], pageInfo: { total: 0, limit: 20, offset: 0 } })),
      getAgentSettings: mock(async () => null),
    };
    const authorization = {
      canManageAgent: mock(async () => true),
    };

    const result = await listAgentIntegrations(
      { agentId: "agent_1" },
      { userId: "user_1" },
      { query, authorization }
    );

    expect(result.items[0]?.integrationKey).toBe("slack");
  });
});
