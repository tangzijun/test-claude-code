import { getUser } from "@/lib/auth-server";
import { createDrizzleAgentApiKeyAdapter } from "@/lib/agent-os-adapters/persistence/drizzle";
import {
  type AgentOsApiKeyCreateBody,
  type AgentOsRouteParams,
  badRequestResponse,
  type CreateAgentApiKeyResponseBody,
  forbiddenResponse,
  invalidRequestResponse,
  type ListAgentApiKeysResponseBody,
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
  const adapter = createDrizzleAgentApiKeyAdapter();
  const canManage = await adapter.canManageAgent({
    agentId,
    userId: user.id,
  });

  if (!canManage) {
    return forbiddenResponse();
  }

  const keys = await adapter.listAgentApiKeys({ agentId });
  return Response.json({
    ok: true,
    list: keys,
  } satisfies ListAgentApiKeysResponseBody);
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
  const adapter = createDrizzleAgentApiKeyAdapter();
  const canManage = await adapter.canManageAgent({
    agentId,
    userId: user.id,
  });

  if (!canManage) {
    return forbiddenResponse();
  }

  let body: AgentOsApiKeyCreateBody;
  try {
    body = await req.json();
  } catch {
    return invalidRequestResponse();
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name) {
    return badRequestResponse("name is required");
  }

  const expiresAt =
    typeof body.expiresAt === "string" && body.expiresAt
      ? new Date(body.expiresAt)
      : null;

  if (expiresAt && Number.isNaN(expiresAt.getTime())) {
    return badRequestResponse("expiresAt must be a valid ISO date");
  }

  const created = await adapter.createAgentApiKey({
    agentId,
    name,
    createdBy: user.id,
    expiresAt,
  });

  return Response.json(
    {
      ok: true,
      item: created,
    } satisfies CreateAgentApiKeyResponseBody,
    { status: 201 }
  );
}
