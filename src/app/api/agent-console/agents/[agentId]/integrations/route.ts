import { getUser } from "@/lib/auth-server";
import { listAgentIntegrations } from "@/lib/agent-os-management-application";
import {
  createDrizzleAgentApiKeyAdapter,
  createDrizzleAgentOsManagementQueryAdapter,
} from "@/lib/agent-os-adapters/persistence/drizzle";
import {
  forbiddenResponse,
  unauthorizedResponse,
} from "@/lib/agent-os-adapters/http/contracts";

export async function GET(
  _req: Request,
  context: { params: Promise<{ agentId: string }> }
) {
  const user = await getUser();
  if (!user) {
    return unauthorizedResponse();
  }

  const { agentId } = await context.params;
  const query = createDrizzleAgentOsManagementQueryAdapter();
  const authorization = createDrizzleAgentApiKeyAdapter();

  try {
    const item = await listAgentIntegrations(
      { agentId },
      { userId: user.id },
      { query, authorization }
    );

    return Response.json({
      ok: true,
      item,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "forbidden") {
      return forbiddenResponse();
    }
    throw error;
  }
}
