import { describe, expect, it, mock } from "bun:test";
import { listAgentTasks } from "./list-agent-tasks";

describe("listAgentTasks", () => {
  it("returns the tasks page model for authorized actors", async () => {
    const query = {
      listManageableAgents: mock(async () => []),
      getAgentWorkspaceShell: mock(async () => null),
      listAgentContacts: mock(async () => ({ items: [], selected: null, pageInfo: { total: 0, limit: 20, offset: 0 } })),
      listAgentTasks: mock(async () => ({
        items: [
          {
            id: "task_1",
            title: "Send daily summary",
            status: "active",
            targetContactName: "Boss",
            lastRunAt: new Date("2026-03-26T00:00:00.000Z"),
            lastRunSummary: "task_created",
          },
        ],
        selected: null,
        pageInfo: { total: 1, limit: 20, offset: 0 },
      })),
      listAgentRuns: mock(async () => ({ items: [], selected: null, pageInfo: { total: 0, limit: 20, offset: 0 } })),
      getAgentRunDetails: mock(async () => null),
    };
    const authorization = {
      canManageAgent: mock(async () => true),
    };

    const result = await listAgentTasks(
      { agentId: "agent_1" },
      { userId: "user_1" },
      { query, authorization }
    );

    expect(result.items[0]?.id).toBe("task_1");
  });
});
