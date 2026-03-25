import { describe, expect, it, mock } from "bun:test";
import { listAgentRuns } from "./list-agent-runs";

describe("listAgentRuns", () => {
  it("returns the runs page model for authorized actors", async () => {
    const query = {
      listManageableAgents: mock(async () => []),
      getAgentWorkspaceShell: mock(async () => null),
      listAgentContacts: mock(async () => ({ items: [], selected: null, pageInfo: { total: 0, limit: 20, offset: 0 } })),
      listAgentTasks: mock(async () => ({ items: [], selected: null, pageInfo: { total: 0, limit: 20, offset: 0 } })),
      listAgentRuns: mock(async () => ({
        items: [
          {
            id: "run_1",
            status: "completed",
            truthState: "created",
            reasonCode: "task_created",
            contactName: "Boss",
            taskTitle: "Send daily summary",
            createdAt: new Date("2026-03-26T00:00:00.000Z"),
          },
        ],
        selected: null,
        pageInfo: { total: 1, limit: 20, offset: 0 },
      })),
      getAgentRunDetails: mock(async () => null),
    };
    const authorization = {
      canManageAgent: mock(async () => true),
    };

    const result = await listAgentRuns(
      { agentId: "agent_1" },
      { userId: "user_1" },
      { query, authorization }
    );

    expect(result.items[0]?.truthState).toBe("created");
  });
});
