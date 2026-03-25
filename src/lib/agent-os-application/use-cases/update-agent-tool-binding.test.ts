import { describe, expect, it, mock } from "bun:test";
import { updateAgentToolBinding } from "./update-agent-tool-binding";

describe("updateAgentToolBinding", () => {
  it("delegates one tool binding policy update to the managed integrations port", async () => {
    const updateAgentToolBindingPort = mock(async () => ({
      bindingId: "binding_1",
    }));

    const result = await updateAgentToolBinding(
      {
        agentId: "agent_1",
        integrationId: "integration_1",
        integrationToolId: "tool_1",
        status: "enabled",
        executionPolicy: "allow",
        triggerPolicy: "agent_may_execute",
        createdBy: "user_1",
      },
      {
        managedIntegrations: {
          updateAgentToolBinding: updateAgentToolBindingPort,
        },
      }
    );

    expect(updateAgentToolBindingPort).toHaveBeenCalledWith({
      agentId: "agent_1",
      integrationId: "integration_1",
      integrationToolId: "tool_1",
      status: "enabled",
      executionPolicy: "allow",
      triggerPolicy: "agent_may_execute",
      createdBy: "user_1",
    });
    expect(result).toEqual({ bindingId: "binding_1" });
  });
});
