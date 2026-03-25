import { getUser } from "@/lib/auth-server";
import { getAgentRunDetails } from "@/lib/agent-os-management-application";
import {
  createDrizzleAgentApiKeyAdapter,
  createDrizzleAgentOsManagementQueryAdapter,
} from "@/lib/agent-os-adapters/persistence/drizzle";
import {
  forbiddenResponse,
  notFoundResponse,
  unauthorizedResponse,
} from "@/lib/agent-os-adapters/http/contracts";

export async function GET(
  _req: Request,
  context: { params: Promise<{ agentId: string; runId: string }> }
) {
  const user = await getUser();
  if (!user) {
    return unauthorizedResponse();
  }

  const { agentId, runId } = await context.params;
  const query = createDrizzleAgentOsManagementQueryAdapter();
  const authorization = createDrizzleAgentApiKeyAdapter();

  try {
    const item = await getAgentRunDetails(
      { agentId, runId },
      { userId: user.id },
      { query, authorization }
    );

    if (!item) {
      return notFoundResponse();
    }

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
