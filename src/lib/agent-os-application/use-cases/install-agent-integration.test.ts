import { describe, expect, it, mock } from "bun:test";
import { installAgentIntegration } from "./install-agent-integration";

describe("installAgentIntegration", () => {
  it("installs one agent-scoped managed integration through the port", async () => {
    const installAgentIntegrationPort = mock(async () => ({
      integrationId: "integration_1",
    }));

    const result = await installAgentIntegration(
      {
        agentId: "agent_1",
        integrationKey: "slack",
        installedBy: "user_1",
        config: { workspace: "acme" },
      },
      {
        managedIntegrations: {
          installAgentIntegration: installAgentIntegrationPort,
        },
      }
    );

    expect(installAgentIntegrationPort).toHaveBeenCalledWith({
      agentId: "agent_1",
      integrationKey: "slack",
      installedBy: "user_1",
      config: { workspace: "acme" },
    });
    expect(result).toEqual({ integrationId: "integration_1" });
  });
});
