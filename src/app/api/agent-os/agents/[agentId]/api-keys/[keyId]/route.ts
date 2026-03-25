import { getUser } from "@/lib/auth-server";
import { createDrizzleAgentApiKeyAdapter } from "@/lib/agent-os-adapters/persistence/drizzle";
import {
  type AgentOsApiKeyRouteParams,
  forbiddenResponse,
  type RevokeAgentApiKeyResponseBody,
  unauthorizedResponse,
} from "@/lib/agent-os-adapters/http/contracts";

export async function DELETE(
  _req: Request,
  context: {
    params: Promise<AgentOsApiKeyRouteParams>;
  }
) {
  const user = await getUser();
  if (!user) {
    return unauthorizedResponse();
  }

  const { agentId, keyId } = await context.params;
  const adapter = createDrizzleAgentApiKeyAdapter();
  const canManage = await adapter.canManageAgent({
    agentId,
    userId: user.id,
  });

  if (!canManage) {
    return forbiddenResponse();
  }

  await adapter.revokeAgentApiKey({
    agentId,
    keyId,
  });

  return Response.json({
    ok: true,
  } satisfies RevokeAgentApiKeyResponseBody);
}
