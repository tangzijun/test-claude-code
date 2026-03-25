import {
  listMessageInteractionHistory,
  runMessageInteraction,
} from "@/lib/agent-os-application";
import type {
  ListMessageInteractionHistoryDeps,
  RunMessageInteractionDeps,
} from "@/lib/agent-os-application";
import type {
  AgentOsContactRouteParams,
  ListMessagesResponseBody,
  RunMessageRequestBody,
  RunMessageResponseBody,
} from "./contracts";

export type RunMessageHttpRequest = {
  params: AgentOsContactRouteParams;
  body: RunMessageRequestBody;
};

export type RunMessageHttpResponse =
  | {
      status: 200;
      body: RunMessageResponseBody;
    }
  | {
      status: 400;
      body: {
        ok: false;
        error: "invalid_request";
      };
    };

export type ListMessageHttpRequest = {
  params: AgentOsContactRouteParams;
};

export type ListMessageHttpResponse = {
  status: 200;
  body: ListMessagesResponseBody;
};

export async function handleRunMessageHttpRequest(
  request: RunMessageHttpRequest,
  deps: RunMessageInteractionDeps
): Promise<RunMessageHttpResponse> {
  if (request.body.content.trim().length === 0) {
    return {
      status: 400,
      body: {
        ok: false,
        error: "invalid_request",
      },
    };
  }

  const result = await runMessageInteraction(
    {
      agentId: request.params.agentId,
      currentContactId: request.params.contactId,
      message: {
        content: request.body.content,
      },
    },
    deps
  );

  return {
    status: 200,
    body: {
      ok: true,
      outcome: result.outcome,
    },
  };
}

export async function handleListMessageHttpRequest(
  request: ListMessageHttpRequest,
  deps: ListMessageInteractionHistoryDeps
): Promise<ListMessageHttpResponse> {
  const result = await listMessageInteractionHistory(
    {
      agentId: request.params.agentId,
      currentContactId: request.params.contactId,
    },
    deps
  );

  return {
    status: 200,
    body: {
      ok: true,
      messages: result.messages,
    },
  };
}
