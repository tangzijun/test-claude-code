import type { AgentOsManagementActor } from "../contracts/actor";
import type { AgentOsManagementAuthorizationPort } from "../ports/authorization-port";
import type { AgentOsManagementQueryPort } from "../ports/agent-os-management-query-port";

export type ListAgentIntegrationsDeps = {
  query: AgentOsManagementQueryPort;
  authorization: AgentOsManagementAuthorizationPort;
};

export async function listAgentIntegrations(
  input: { agentId: string },
  actor: AgentOsManagementActor,
  deps: ListAgentIntegrationsDeps
) {
  const canManage = await deps.authorization.canManageAgent({
    agentId: input.agentId,
    userId: actor.userId,
  });
  if (!canManage) {
    throw new Error("forbidden");
  }

  return deps.query.listAgentIntegrations({
    agentId: input.agentId,
    userId: actor.userId,
  });
}
