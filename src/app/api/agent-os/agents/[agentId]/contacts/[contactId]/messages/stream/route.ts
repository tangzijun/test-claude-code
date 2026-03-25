import {
  authorizeAgentApiKeyRequest,
  createConsoleAgentOsObservabilityAdapter,
  createDrizzleAgentOsAdapterSet,
  handleRunMessageStreamHttpRequest,
  invalidRequestResponse,
} from "@/lib/agent-os-adapters";
import type {
  AgentOsContactRouteParams,
  RunMessageRequestBody,
} from "@/lib/agent-os-adapters";

export async function POST(
  req: Request,
  context: {
    params: Promise<AgentOsContactRouteParams>;
  }
) {
  const params = await context.params;
  const authResult = await authorizeAgentApiKeyRequest(req, {
    agentId: params.agentId,
  });
  if (!authResult.ok) {
    return Response.json(authResult.body, {
      status: authResult.status,
    });
  }

  let body: RunMessageRequestBody;

  try {
    body = await req.json();
  } catch {
    return invalidRequestResponse();
  }

  return handleRunMessageStreamHttpRequest(
    {
      params,
      body: {
        content: typeof body.content === "string" ? body.content : "",
      },
    },
    createDrizzleAgentOsAdapterSet(undefined, {
      observability: createConsoleAgentOsObservabilityAdapter(),
    })
  );
}
