import { describe, expect, it, mock } from "bun:test";
import { listManageableAgents } from "./list-manageable-agents";

describe("listManageableAgents", () => {
  it("returns the manageable agent card list for the current actor", async () => {
    const query = {
      listManageableAgents: mock(async () => [
        {
          id: "agent_1",
          name: "Operations Assistant",
          summary: "Handles daily summaries",
          status: "active",
          contactCount: 24,
          taskCount: 3,
          lastActivityAt: new Date("2026-03-26T00:00:00.000Z"),
        },
      ]),
      getAgentWorkspaceShell: mock(async () => null),
    };

    const result = await listManageableAgents(
      { userId: "user_1" },
      { query }
    );

    expect(query.listManageableAgents).toHaveBeenCalledTimes(1);
    expect(query.listManageableAgents).toHaveBeenCalledWith({
      userId: "user_1",
    });
    expect(result).toEqual([
      expect.objectContaining({
        id: "agent_1",
        contactCount: 24,
      }),
    ]);
  });
});
