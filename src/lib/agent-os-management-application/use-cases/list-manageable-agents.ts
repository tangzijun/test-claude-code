import type { AgentOsManagementActor } from "../contracts/actor";
import type { AgentOsManagementQueryPort } from "../ports/agent-os-management-query-port";

export type ListManageableAgentsDeps = {
  query: AgentOsManagementQueryPort;
};

export async function listManageableAgents(
  actor: AgentOsManagementActor,
  deps: ListManageableAgentsDeps
) {
  return deps.query.listManageableAgents({
    userId: actor.userId,
  });
}
