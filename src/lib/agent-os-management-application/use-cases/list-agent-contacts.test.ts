import { describe, expect, it, mock } from "bun:test";
import { listAgentContacts } from "./list-agent-contacts";

describe("listAgentContacts", () => {
  it("rejects actors who cannot manage the target agent", async () => {
    const query = {
      listManageableAgents: mock(async () => []),
      getAgentWorkspaceShell: mock(async () => null),
      listAgentContacts: mock(async () => ({
        items: [],
        selected: null,
        pageInfo: { total: 0, limit: 20, offset: 0 },
      })),
      listAgentTasks: mock(async () => ({ items: [], selected: null, pageInfo: { total: 0, limit: 20, offset: 0 } })),
      listAgentRuns: mock(async () => ({ items: [], selected: null, pageInfo: { total: 0, limit: 20, offset: 0 } })),
      getAgentRunDetails: mock(async () => null),
    };
    const authorization = {
      canManageAgent: mock(async () => false),
    };

    await expect(
      listAgentContacts({ agentId: "agent_1" }, { userId: "user_1" }, { query, authorization })
    ).rejects.toThrow("forbidden");
  });

  it("returns the contacts page model for authorized actors", async () => {
    const query = {
      listManageableAgents: mock(async () => []),
      getAgentWorkspaceShell: mock(async () => null),
      listAgentContacts: mock(async () => ({
        items: [
          {
            id: "contact_1",
            name: "Boss",
            summary: "Primary stakeholder",
            lastMessagePreview: "Send the summary",
            lastInteractedAt: new Date("2026-03-26T00:00:00.000Z"),
          },
        ],
        selected: null,
        pageInfo: { total: 1, limit: 20, offset: 0 },
      })),
      listAgentTasks: mock(async () => ({ items: [], selected: null, pageInfo: { total: 0, limit: 20, offset: 0 } })),
      listAgentRuns: mock(async () => ({ items: [], selected: null, pageInfo: { total: 0, limit: 20, offset: 0 } })),
      getAgentRunDetails: mock(async () => null),
    };
    const authorization = {
      canManageAgent: mock(async () => true),
    };

    const result = await listAgentContacts(
      { agentId: "agent_1" },
      { userId: "user_1" },
      { query, authorization }
    );

    expect(query.listAgentContacts).toHaveBeenCalledWith({
      agentId: "agent_1",
      userId: "user_1",
    });
    expect(result.pageInfo.total).toBe(1);
  });
});
