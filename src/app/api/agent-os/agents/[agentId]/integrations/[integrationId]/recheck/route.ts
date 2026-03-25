import { getUser } from "@/lib/auth-server";
import { recheckAgentIntegration } from "@/lib/agent-os-application";
import { createDrizzleAgentOsManagedIntegrationsAdapter } from "@/lib/agent-os-adapters/persistence/drizzle";
import {
  type AgentOsIntegrationRouteParams,
  forbiddenResponse,
  type RecheckAgentIntegrationResponseBody,
  unauthorizedResponse,
} from "@/lib/agent-os-adapters/http/contracts";

export async function POST(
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

  const result = await recheckAgentIntegration(
    { agentId, integrationId },
    { managedIntegrations }
  );

  return Response.json({
    ok: true,
    item: result,
  } satisfies RecheckAgentIntegrationResponseBody);
}
