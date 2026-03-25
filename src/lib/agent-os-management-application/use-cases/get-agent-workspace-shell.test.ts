import { describe, expect, it, mock } from "bun:test";
import { getAgentWorkspaceShell } from "./get-agent-workspace-shell";

describe("getAgentWorkspaceShell", () => {
  it("rejects actors who cannot manage the target agent", async () => {
    const query = {
      listManageableAgents: mock(async () => []),
      getAgentWorkspaceShell: mock(async () => null),
    };
    const authorization = {
      canManageAgent: mock(async () => false),
    };

    await expect(
      getAgentWorkspaceShell(
        { agentId: "agent_1" },
        { userId: "user_1" },
        { query, authorization }
      )
    ).rejects.toThrow("forbidden");

    expect(authorization.canManageAgent).toHaveBeenCalledWith({
      agentId: "agent_1",
      userId: "user_1",
    });
    expect(query.getAgentWorkspaceShell).not.toHaveBeenCalled();
  });

  it("returns the workspace shell for authorized actors", async () => {
    const query = {
      listManageableAgents: mock(async () => []),
      getAgentWorkspaceShell: mock(async () => ({
        agent: {
          id: "agent_1",
          name: "Operations Assistant",
          summary: "Handles daily summaries",
          status: "active",
        },
        navigation: {
          contacts: true,
          tasks: true,
          runs: true,
          integrations: true,
          apiKeys: true,
          settings: true,
        },
        capabilities: {
          canEdit: true,
          canManageApiKeys: true,
        },
      })),
    };
    const authorization = {
      canManageAgent: mock(async () => true),
    };

    const result = await getAgentWorkspaceShell(
      { agentId: "agent_1" },
      { userId: "user_1" },
      { query, authorization }
    );

    expect(query.getAgentWorkspaceShell).toHaveBeenCalledTimes(1);
    expect(query.getAgentWorkspaceShell).toHaveBeenCalledWith({
      agentId: "agent_1",
      userId: "user_1",
    });
    expect(result).toEqual(
      expect.objectContaining({
        agent: expect.objectContaining({
          id: "agent_1",
        }),
      })
    );
  });
});
