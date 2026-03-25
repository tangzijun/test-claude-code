import { describe, expect, it } from "bun:test";
import {
  getAgentWorkspaceShell,
  listManageableAgents,
} from "@/lib/agent-os-management-application";
import type {
  AgentOsManagementActor,
  AgentOsManagementCommandPort,
  AgentOsManagementQueryPort,
  AgentOsManagementAuthorizationPort,
} from "@/lib/agent-os-management-application";

describe("agent-os-management-application exports", () => {
  it("exports the initial management use cases and port types", () => {
    expect(typeof listManageableAgents).toBe("function");
    expect(typeof getAgentWorkspaceShell).toBe("function");

    const _actor: AgentOsManagementActor = {
      userId: "user_1",
    };

    expect(_actor.userId).toBe("user_1");

    const _queryPort: AgentOsManagementQueryPort = {
      listManageableAgents: async () => [],
      getAgentWorkspaceShell: async () => null,
    };

    expect(typeof _queryPort.listManageableAgents).toBe("function");

    const _commandPort: AgentOsManagementCommandPort = {};

    expect(_commandPort).toEqual({});

    const _authorizationPort: AgentOsManagementAuthorizationPort = {
      canManageAgent: async () => true,
    };

    expect(typeof _authorizationPort.canManageAgent).toBe("function");
  });
});
