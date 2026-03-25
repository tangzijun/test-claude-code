import { describe, expect, it, mock } from "bun:test";
import { recheckAgentIntegration } from "./recheck-agent-integration";

describe("recheckAgentIntegration", () => {
  it("delegates one recheck request to the managed integrations port", async () => {
    const recheckAgentIntegrationPort = mock(async () => ({
      integrationId: "integration_1",
      installationState: "ready",
      healthState: "ok",
    }));

    const result = await recheckAgentIntegration(
      {
        agentId: "agent_1",
        integrationId: "integration_1",
      },
      {
        managedIntegrations: {
          recheckAgentIntegration: recheckAgentIntegrationPort,
        },
      }
    );

    expect(recheckAgentIntegrationPort).toHaveBeenCalledWith({
      agentId: "agent_1",
      integrationId: "integration_1",
    });
    expect(result).toEqual({
      integrationId: "integration_1",
      installationState: "ready",
      healthState: "ok",
    });
  });
});
