import type { AgentOsManagementActor } from "../contracts/actor";
import type { AgentOsManagementAuthorizationPort } from "../ports/authorization-port";
import type { AgentOsManagementQueryPort } from "../ports/agent-os-management-query-port";

export type ListAgentApiKeysDeps = {
  query: AgentOsManagementQueryPort;
  authorization: AgentOsManagementAuthorizationPort;
};

export async function listAgentApiKeys(
  input: { agentId: string },
  actor: AgentOsManagementActor,
  deps: ListAgentApiKeysDeps
) {
  const canManage = await deps.authorization.canManageAgent({
    agentId: input.agentId,
    userId: actor.userId,
  });
  if (!canManage) {
    throw new Error("forbidden");
  }

  return deps.query.listAgentApiKeys({
    agentId: input.agentId,
    userId: actor.userId,
  });
}
