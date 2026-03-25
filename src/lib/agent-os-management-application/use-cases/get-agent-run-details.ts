import type { AgentOsManagementActor } from "../contracts/actor";
import type { AgentOsManagementAuthorizationPort } from "../ports/authorization-port";
import type { AgentOsManagementQueryPort } from "../ports/agent-os-management-query-port";

export type GetAgentRunDetailsDeps = {
  query: AgentOsManagementQueryPort;
  authorization: AgentOsManagementAuthorizationPort;
};

export async function getAgentRunDetails(
  input: { agentId: string; runId: string },
  actor: AgentOsManagementActor,
  deps: GetAgentRunDetailsDeps
) {
  const canManage = await deps.authorization.canManageAgent({
    agentId: input.agentId,
    userId: actor.userId,
  });
  if (!canManage) {
    throw new Error("forbidden");
  }

  return deps.query.getAgentRunDetails({
    agentId: input.agentId,
    runId: input.runId,
    userId: actor.userId,
  });
}
