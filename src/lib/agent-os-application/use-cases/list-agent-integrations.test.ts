import { describe, expect, it, mock } from "bun:test";
import { listAgentIntegrations } from "./list-agent-integrations";

describe("listAgentIntegrations", () => {
  it("delegates listing to the managed integrations port", async () => {
    const listAgentIntegrationsPort = mock(async () => [
      {
        id: "integration_1",
        integrationKey: "slack",
        status: "active",
        installationState: "ready",
        healthState: "ok",
        tools: [],
      },
    ]);

    const result = await listAgentIntegrations(
      {
        agentId: "agent_1",
      },
      {
        managedIntegrations: {
          listAgentIntegrations: listAgentIntegrationsPort,
        },
      }
    );

    expect(listAgentIntegrationsPort).toHaveBeenCalledWith({
      agentId: "agent_1",
    });
    expect(result.integrations).toEqual([
      expect.objectContaining({
        integrationKey: "slack",
      }),
    ]);
  });
});
