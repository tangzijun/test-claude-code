import { getUser } from "@/lib/auth-server";
import { createDrizzleContactManagementAdapter } from "@/lib/agent-os-adapters/persistence/drizzle";
import {
  badRequestResponse,
  type AgentOsContactBody,
  type AgentOsRouteParams,
  type ContactResponseBody,
  forbiddenResponse,
  invalidRequestResponse,
  type ListContactsResponseBody,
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
  const adapter = createDrizzleContactManagementAdapter();
  const canManage = await adapter.canManageAgent({
    agentId,
    userId: user.id,
  });

  if (!canManage) {
    return forbiddenResponse();
  }

  const list = await adapter.listContacts({ agentId });
  return Response.json({
    ok: true,
    list,
  } satisfies ListContactsResponseBody);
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

  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name) {
    return badRequestResponse("name is required");
  }

  const item = await adapter.createContact({
    agentId,
    createdBy: user.id,
    name,
    status: typeof body.status === "string" ? body.status : undefined,
    notes: typeof body.notes === "string" || body.notes === null ? body.notes : undefined,
    metadata:
      body.metadata && typeof body.metadata === "object"
        ? (body.metadata as Record<string, unknown>)
        : undefined,
    permissions: Array.isArray(body.permissions)
      ? body.permissions.filter((item): item is any => typeof item === "string")
      : undefined,
  });

  return Response.json(
    {
      ok: true,
      item,
    } satisfies ContactResponseBody,
    { status: 201 }
  );
}
