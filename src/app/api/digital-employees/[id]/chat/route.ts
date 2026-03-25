import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { digitalEmployeeChatMessages } from "@/lib/db/schema";
import {
  executeAndPersistDigitalEmployeeChat,
} from "@/lib/digital-employees/service";
import { buildDigitalEmployeeChatStreamEvents } from "@/lib/digital-employees/chat-messages";
import { streamDigitalEmployeeAssistantText } from "@/lib/digital-employees/chat-stream";
import { mapDigitalEmployeeChatError } from "@/lib/digital-employees/runtime-route-contracts";
import { eq } from "drizzle-orm";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

export async function POST(req: Request, context: RouteContext) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  const message = body?.message?.trim();
  if (!message) {
    return NextResponse.json({ error: "message is required" }, { status: 400 });
  }

  try {
    const encoder = new TextEncoder();
    let clientDisconnected = false;
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const writeEvent = (event: unknown) => {
          if (clientDisconnected) {
            return false;
          }

          try {
            controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
            return true;
          } catch {
            clientDisconnected = true;
            return false;
          }
        };

        try {
          writeEvent({
            type: "process",
            payload: {
              id: `process-${crypto.randomUUID()}`,
              type: "process",
              badge: "处理中",
              title: "正在整理这次请求",
              content: "我会先判断这次请求属于回复、草稿还是执行动作。",
            },
          });

          const result = await executeAndPersistDigitalEmployeeChat({
            userId: user.id,
            employeeId: id,
            message,
          });

          const events = buildDigitalEmployeeChatStreamEvents({
            requestMessage: message,
            result,
          });
          const assistantDeltaEvents = events.filter(
            (event) => event.type === "assistant_delta"
          );
          const nonAssistantEvents = events.filter(
            (event) => event.type !== "assistant_delta"
          );

          if (assistantDeltaEvents.length > 0) {
            const assistantMessageId = assistantDeltaEvents[0]?.payload.messageId;
            const assistantTitle = assistantDeltaEvents[0]?.payload.title ?? "我已理解你的请求";
            let assistantText = "";

            if (assistantMessageId) {
              for await (const chunk of streamDigitalEmployeeAssistantText({
                requestMessage: message,
                result,
              })) {
                assistantText += chunk;
                writeEvent({
                  type: "assistant_delta",
                  payload: {
                    messageId: assistantMessageId,
                    title: assistantTitle,
                    chunk,
                  },
                });
              }

              if (assistantText.trim()) {
                await db
                  .update(digitalEmployeeChatMessages)
                  .set({
                    title: assistantTitle,
                    content: assistantText,
                  })
                  .where(eq(digitalEmployeeChatMessages.id, assistantMessageId));
              }
            }
          }

          for (const event of nonAssistantEvents) {
            writeEvent(event);
          }
        } catch (error) {
          const response = mapDigitalEmployeeChatError(error);
          if (!clientDisconnected) {
            writeEvent({
              type: "error",
              payload: {
                error: response.error,
                runId: response.runId ?? null,
              },
            });
          }
        } finally {
          if (!clientDisconnected) {
            try {
              controller.close();
            } catch {
              clientDisconnected = true;
            }
          }
        }
      },
      cancel() {
        clientDisconnected = true;
      },
    });

    return new Response(stream, {
      status: 200,
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
      },
    });
  } catch (error) {
    const response = mapDigitalEmployeeChatError(error);
    const { status, ...body } = response;
    return NextResponse.json(body, { status });
  }
}
