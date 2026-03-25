import { getUser } from "@/lib/auth-server";
import { createDrizzleContactManagementAdapter } from "@/lib/agent-os-adapters/persistence/drizzle";
import {
  type AgentOsContactBody,
  type AgentOsContactRouteParams,
  type ContactResponseBody,
  forbiddenResponse,
  invalidRequestResponse,
  badRequestResponse,
  notFoundResponse,
  unauthorizedResponse,
} from "@/lib/agent-os-adapters/http/contracts";

export async function GET(
  _req: Request,
  context: {
    params: Promise<AgentOsContactRouteParams>;
  }
) {
  const user = await getUser();
  if (!user) {
    return unauthorizedResponse();
  }

  const { agentId, contactId } = await context.params;
  const adapter = createDrizzleContactManagementAdapter();
  const canManage = await adapter.canManageAgent({
    agentId,
    userId: user.id,
  });

  if (!canManage) {
    return forbiddenResponse();
  }

  const item = await adapter.getContact({ agentId, contactId });
  if (!item) {
    return notFoundResponse();
  }

  return Response.json({
    ok: true,
    item,
  } satisfies ContactResponseBody);
}

export async function PATCH(
  req: Request,
  context: {
    params: Promise<AgentOsContactRouteParams>;
  }
) {
  const user = await getUser();
  if (!user) {
    return unauthorizedResponse();
  }

  const { agentId, contactId } = await context.params;
  const adapter = createDrizzleContactManagementAdapter();
  const canManage = await adapter.canManageAgent({
    agentId,
    userId: user.id,
  });

  if (!canManage) {
    return forbiddenResponse();
  }

  let body: AgentOsContactBody;
  try {
    body = await req.json();
  } catch {
    return invalidRequestResponse();
  }

  if (body.name !== undefined && typeof body.name === "string" && !body.name.trim()) {
    return badRequestResponse("name must not be empty");
  }

  const item = await adapter.updateContact({
    agentId,
    contactId,
    patch: {
      name: typeof body.name === "string" ? body.name.trim() : undefined,
      status: typeof body.status === "string" ? body.status : undefined,
      notes: typeof body.notes === "string" || body.notes === null ? body.notes : undefined,
      metadata:
        body.metadata && typeof body.metadata === "object"
          ? (body.metadata as Record<string, unknown>)
          : undefined,
      permissions: Array.isArray(body.permissions)
        ? body.permissions.filter((item): item is any => typeof item === "string")
        : undefined,
    },
  });

  if (!item) {
    return notFoundResponse();
  }

  return Response.json({
    ok: true,
    item,
  } satisfies ContactResponseBody);
}
