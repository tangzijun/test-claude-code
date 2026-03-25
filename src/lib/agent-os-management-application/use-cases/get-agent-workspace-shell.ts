import type { AgentOsManagementActor } from "../contracts/actor";
import type { AgentOsManagementAuthorizationPort } from "../ports/authorization-port";
import type { AgentOsManagementQueryPort } from "../ports/agent-os-management-query-port";

export type GetAgentWorkspaceShellDeps = {
  query: AgentOsManagementQueryPort;
  authorization: AgentOsManagementAuthorizationPort;
};

export async function getAgentWorkspaceShell(
  input: { agentId: string },
  actor: AgentOsManagementActor,
  deps: GetAgentWorkspaceShellDeps
) {
  const canManage = await deps.authorization.canManageAgent({
    agentId: input.agentId,
    userId: actor.userId,
  });
  if (!canManage) {
    throw new Error("forbidden");
  }

  return deps.query.getAgentWorkspaceShell({
    agentId: input.agentId,
    userId: actor.userId,
  });
}
