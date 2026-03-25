import { runMessageInteraction } from "@/lib/agent-os-application";
import type { RunMessageInteractionDeps } from "@/lib/agent-os-application";
import type {
  AgentOsContactRouteParams,
  AgentOsStreamEvent,
  RunMessageRequestBody,
} from "./contracts";

export type RunMessageStreamHttpRequest = {
  params: AgentOsContactRouteParams;
  body: RunMessageRequestBody;
};

export async function handleRunMessageStreamHttpRequest(
  request: RunMessageStreamHttpRequest,
  deps: RunMessageInteractionDeps
): Promise<Response> {
  if (request.body.content.trim().length === 0) {
    return Response.json(
      {
        ok: false,
        error: "invalid_request",
      },
      { status: 400 }
    );
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const write = (event: AgentOsStreamEvent) => {
        controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      };

      try {
        write({
          type: "process",
          payload: {
            stage: "running",
          },
        });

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

        write({
          type: "done",
          payload: {
            ok: true,
            outcome: result.outcome,
          },
        });
      } catch (error) {
        write({
          type: "error",
          payload: {
            error: error instanceof Error ? error.message : "stream_failed",
          },
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
    },
  });
}
