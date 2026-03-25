import { getUser } from "@/lib/auth-server";
import { updateAgentToolBinding } from "@/lib/agent-os-application";
import { createDrizzleAgentOsManagedIntegrationsAdapter } from "@/lib/agent-os-adapters/persistence/drizzle";
import {
  badRequestResponse,
  type AgentOsIntegrationToolRouteParams,
  type AgentOsToolBindingPatchBody,
  forbiddenResponse,
  invalidRequestResponse,
  type UpdateAgentToolBindingResponseBody,
  unauthorizedResponse,
} from "@/lib/agent-os-adapters/http/contracts";

export async function PATCH(
  req: Request,
  context: {
    params: Promise<AgentOsIntegrationToolRouteParams>;
  }
) {
  const user = await getUser();
  if (!user) {
    return unauthorizedResponse();
  }

  const { agentId, integrationId, toolId } = await context.params;
  const managedIntegrations = createDrizzleAgentOsManagedIntegrationsAdapter();
  const canManage = await managedIntegrations.canManageAgent({
    agentId,
    userId: user.id,
  });

  if (!canManage) {
    return forbiddenResponse();
  }

  let body: AgentOsToolBindingPatchBody;
  try {
    body = await req.json();
  } catch {
    return invalidRequestResponse();
  }

  const executionPolicy =
    typeof body.executionPolicy === "string" ? body.executionPolicy.trim() : "";
  const triggerPolicy =
    typeof body.triggerPolicy === "string" ? body.triggerPolicy.trim() : "";

  if (!executionPolicy) {
    return badRequestResponse("executionPolicy is required");
  }

  if (!triggerPolicy) {
    return badRequestResponse("triggerPolicy is required");
  }

  const status = typeof body.status === "string" ? body.status.trim() : "";
  if (!status) {
    return badRequestResponse("status is required");
  }

  const result = await updateAgentToolBinding(
    {
      agentId,
      integrationId,
      integrationToolId: toolId,
      status,
      executionPolicy,
      triggerPolicy,
      createdBy: user.id,
    },
    { managedIntegrations }
  );

  return Response.json({
    ok: true,
    item: result,
  } satisfies UpdateAgentToolBindingResponseBody);
}
