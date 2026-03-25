import type { AgentOsManagementActor } from "../contracts/actor";
import type { AgentOsManagementAuthorizationPort } from "../ports/authorization-port";
import type { AgentOsManagementQueryPort } from "../ports/agent-os-management-query-port";

export type GetAgentSettingsDeps = {
  query: AgentOsManagementQueryPort;
  authorization: AgentOsManagementAuthorizationPort;
};

export async function getAgentSettings(
  input: { agentId: string },
  actor: AgentOsManagementActor,
  deps: GetAgentSettingsDeps
) {
  const canManage = await deps.authorization.canManageAgent({
    agentId: input.agentId,
    userId: actor.userId,
  });
  if (!canManage) {
    throw new Error("forbidden");
  }

  return deps.query.getAgentSettings({
    agentId: input.agentId,
    userId: actor.userId,
  });
}
