import { getUser } from "@/lib/auth-server";
import {
  installAgentIntegration,
  listAgentIntegrations,
} from "@/lib/agent-os-application";
import { createDrizzleAgentOsManagedIntegrationsAdapter } from "@/lib/agent-os-adapters/persistence/drizzle";
import {
  badRequestResponse,
  type AgentOsIntegrationInstallBody,
  type AgentOsRouteParams,
  forbiddenResponse,
  type InstallAgentIntegrationResponseBody,
  invalidRequestResponse,
  type ListAgentIntegrationsResponseBody,
  unauthorizedResponse,
} from "@/lib/agent-os-adapters/http/contracts";

export async function GET(
  _req: Request,
  context: {
    params: Promise<AgentOsRouteParams>;
  }
) {
  const user = await getUser();
  if (!user) {
    return unauthorizedResponse();
  }

  const { agentId } = await context.params;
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

  return Response.json({
    ok: true,
    list: result.integrations,
  } satisfies ListAgentIntegrationsResponseBody);
}

export async function POST(
  req: Request,
  context: {
    params: Promise<AgentOsRouteParams>;
  }
) {
  const user = await getUser();
  if (!user) {
    return unauthorizedResponse();
  }

  const { agentId } = await context.params;
  const managedIntegrations = createDrizzleAgentOsManagedIntegrationsAdapter();
  const canManage = await managedIntegrations.canManageAgent({
    agentId,
    userId: user.id,
  });

  if (!canManage) {
    return forbiddenResponse();
  }

  let body: AgentOsIntegrationInstallBody;
  try {
    body = await req.json();
  } catch {
    return invalidRequestResponse();
  }

  const integrationKey =
    typeof body.integrationKey === "string" ? body.integrationKey.trim() : "";
  if (!integrationKey) {
    return badRequestResponse("integrationKey is required");
  }

  const result = await installAgentIntegration(
    {
      agentId,
      integrationKey,
      installedBy: user.id,
      config:
        body.config && typeof body.config === "object"
          ? (body.config as Record<string, unknown>)
          : undefined,
    },
    { managedIntegrations }
  );

  return Response.json(
    {
      ok: true,
      item: result,
    } satisfies InstallAgentIntegrationResponseBody,
    { status: 201 }
  );
}
