import { getUser } from "@/lib/auth-server";
import { listAgentIntegrations } from "@/lib/agent-os-application";
import { createDrizzleAgentOsManagedIntegrationsAdapter } from "@/lib/agent-os-adapters/persistence/drizzle";
import {
  type AgentOsIntegrationRouteParams,
  forbiddenResponse,
  type GetAgentIntegrationResponseBody,
  notFoundResponse,
  unauthorizedResponse,
} from "@/lib/agent-os-adapters/http/contracts";

export async function GET(
  _req: Request,
  context: {
    params: Promise<AgentOsIntegrationRouteParams>;
  }
) {
  const user = await getUser();
  if (!user) {
    return unauthorizedResponse();
  }

  const { agentId, integrationId } = await context.params;
  const managedIntegrations = createDrizzleAgentOsManagedIntegrationsAdapter();
  const canManage = await managedIntegrations.canManageAgent({
    agentId,
    userId: user.id,
  });

  if (!canManage) {
    return forbiddenResponse();
  }

  const result = await listAgentIntegrations(
    { agentId },
    { managedIntegrations }
  );
  const item = result.integrations.find(
    (integration) => integration.id === integrationId
  );

  if (!item) {
    return notFoundResponse();
  }

  return Response.json({
    ok: true,
    item,
  } satisfies GetAgentIntegrationResponseBody);
}
