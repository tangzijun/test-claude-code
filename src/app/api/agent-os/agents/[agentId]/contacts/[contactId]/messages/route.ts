import {
  authorizeAgentApiKeyRequest,
  createConsoleAgentOsObservabilityAdapter,
  createDrizzleAgentOsAdapterSet,
  handleListMessageHttpRequest,
  handleRunMessageHttpRequest,
  invalidRequestResponse,
} from "@/lib/agent-os-adapters";
import type {
  AgentOsContactRouteParams,
  ListMessagesRouteResponseBody,
  RunMessageRequestBody,
  RunMessageRouteResponseBody,
} from "@/lib/agent-os-adapters";

export async function GET(
  _req: Request,
  context: {
    params: Promise<AgentOsContactRouteParams>;
  }
) {
  const params = await context.params;
  const authResult = await authorizeAgentApiKeyRequest(_req, {
    agentId: params.agentId,
  });
  if (!authResult.ok) {
    return Response.json(authResult.body, {
      status: authResult.status,
    });
  }

  const response = await handleListMessageHttpRequest(
    {
      params,
    },
    createDrizzleAgentOsAdapterSet(undefined, {
      observability: createConsoleAgentOsObservabilityAdapter(),
    })
  );

  return Response.json(
    response.body satisfies ListMessagesRouteResponseBody,
    {
      status: response.status,
    }
  );
}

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

  const response = await handleRunMessageHttpRequest(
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

  return Response.json(
    response.body satisfies RunMessageRouteResponseBody,
    {
      status: response.status,
    }
  );
}
