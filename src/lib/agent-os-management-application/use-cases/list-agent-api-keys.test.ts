import { describe, expect, it, mock } from "bun:test";
import { listAgentApiKeys } from "./list-agent-api-keys";

describe("listAgentApiKeys", () => {
  it("returns the api keys page model for authorized actors", async () => {
    const query = {
      listManageableAgents: mock(async () => []),
      getAgentWorkspaceShell: mock(async () => null),
      listAgentContacts: mock(async () => ({ items: [], selected: null, pageInfo: { total: 0, limit: 20, offset: 0 } })),
      listAgentTasks: mock(async () => ({ items: [], selected: null, pageInfo: { total: 0, limit: 20, offset: 0 } })),
      listAgentRuns: mock(async () => ({ items: [], selected: null, pageInfo: { total: 0, limit: 20, offset: 0 } })),
      getAgentRunDetails: mock(async () => null),
      listAgentIntegrations: mock(async () => ({ items: [], selected: null, pageInfo: { total: 0, limit: 20, offset: 0 } })),
      listAgentApiKeys: mock(async () => ({
        items: [
          {
            id: "key_1",
            name: "Default Key",
            status: "active",
            keyPrefix: "aok_live_1234",
            lastUsedAt: null,
            createdAt: new Date("2026-03-26T00:00:00.000Z"),
          },
        ],
        pageInfo: { total: 1, limit: 20, offset: 0 },
      })),
      getAgentSettings: mock(async () => null),
    };
    const authorization = {
      canManageAgent: mock(async () => true),
    };

    const result = await listAgentApiKeys(
      { agentId: "agent_1" },
      { userId: "user_1" },
      { query, authorization }
    );

    expect(result.items[0]?.id).toBe("key_1");
  });
});
