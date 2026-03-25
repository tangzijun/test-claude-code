import { describe, expect, it, mock } from "bun:test";
import { getAgentRunDetails } from "./get-agent-run-details";

describe("getAgentRunDetails", () => {
  it("returns the selected run detail model for authorized actors", async () => {
    const query = {
      listManageableAgents: mock(async () => []),
      getAgentWorkspaceShell: mock(async () => null),
      listAgentContacts: mock(async () => ({ items: [], selected: null, pageInfo: { total: 0, limit: 20, offset: 0 } })),
      listAgentTasks: mock(async () => ({ items: [], selected: null, pageInfo: { total: 0, limit: 20, offset: 0 } })),
      listAgentRuns: mock(async () => ({ items: [], selected: null, pageInfo: { total: 0, limit: 20, offset: 0 } })),
      getAgentRunDetails: mock(async () => ({
        id: "run_1",
        outcome: {
          truthState: "created",
          reasonCode: "task_created",
          summary: "Task created",
        },
        execution: {
          status: "completed",
          summaryCode: "task_created",
        },
        memory: {
          suggestions: [],
        },
        audit: {
          events: [],
        },
      })),
    };
    const authorization = {
      canManageAgent: mock(async () => true),
    };

    const result = await getAgentRunDetails(
      { agentId: "agent_1", runId: "run_1" },
      { userId: "user_1" },
      { query, authorization }
    );

    expect(result?.id).toBe("run_1");
    expect(result?.outcome.truthState).toBe("created");
  });
});
