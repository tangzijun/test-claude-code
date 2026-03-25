"use client";

import { useMemo, useRef, useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { zhCN } from "date-fns/locale";
import {
  buildDigitalEmployeeChatFailureState,
  buildDigitalEmployeeChatHeaderSummary,
  buildDigitalEmployeeChatMessages,
  buildDigitalEmployeeChatStatusBanner,
  buildDigitalEmployeeSuggestedReplies,
  type DigitalEmployeeChatStreamEvent,
  resolveDigitalEmployeeLatestBackgroundEvent,
  resolveDigitalEmployeePendingConfirmation,
  type DigitalEmployeeChatFailureState,
  type DigitalEmployeeChatMessage,
} from "@/lib/digital-employees/chat-messages";

export {
  buildDigitalEmployeeChatFailureState,
  buildDigitalEmployeeChatHeaderSummary,
  buildDigitalEmployeeChatMessages,
  buildDigitalEmployeeChatStatusBanner,
  buildDigitalEmployeeSuggestedReplies,
};
export type { DigitalEmployeeChatFailureState, DigitalEmployeeChatMessage };

type DigitalEmployeeChatProps = {
  employeeId: string;
  employeeName: string;
  employeeStatus?: string;
  identity?: string;
  responsibilities?: string[];
  initialMessages?: DigitalEmployeeChatMessage[];
};

export function buildPendingUserChatMessage(requestMessage: string): DigitalEmployeeChatMessage {
  return {
    id: `user-${crypto.randomUUID()}`,
    timestamp: new Date().toISOString(),
    type: "user",
    content: requestMessage,
  };
}

export function buildPendingAssistantChatMessage(): DigitalEmployeeChatMessage {
  return {
    id: `assistant-${crypto.randomUUID()}`,
    timestamp: new Date().toISOString(),
    type: "assistant",
    title: "我已理解你的请求",
    content: "",
  };
}

export function parseDigitalEmployeeStreamEvents(input: string) {
  return input
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => JSON.parse(line) as DigitalEmployeeChatStreamEvent);
}

export function applyDigitalEmployeeAbort(input: {
  messages: DigitalEmployeeChatMessage[];
  assistantMessageId: string;
}) {
  return input.messages.map((message) => {
    if (message.id !== input.assistantMessageId) {
      return message;
    }

    return {
      ...message,
      title: "已停止本次回复",
      content: message.content || "你可以继续输入下一条消息。",
    };
  });
}

export function applyDigitalEmployeeStreamDone(input: {
  messages: DigitalEmployeeChatMessage[];
}) {
  return input.messages.map((message) =>
    message.type === "process" && message.emphasis !== "muted"
      ? { ...message, emphasis: "muted" as const }
      : message
  );
}

export function isStreamingDigitalEmployeeAssistant(input: {
  message: DigitalEmployeeChatMessage;
  streamingAssistantId: string | null;
}) {
  return (
    input.message.type === "assistant" &&
    input.streamingAssistantId === input.message.id
  );
}

function isDigitalEmployeeAbortError(error: unknown) {
  return error instanceof DOMException
    ? error.name === "AbortError"
    : error instanceof Error && error.name === "AbortError";
}

export function applyDigitalEmployeeStreamEvent(input: {
  messages: DigitalEmployeeChatMessage[];
  event: DigitalEmployeeChatStreamEvent;
  assistantMessageId: string;
}) {
  const { event } = input;

  if (event.type === "assistant_delta") {
    return input.messages.map((message) =>
      message.id === input.assistantMessageId
        ? {
            ...message,
            title: event.payload.title,
            content: `${message.content}${event.payload.chunk}`,
          }
        : message
    );
  }

  if (event.type === "process") {
    return [...input.messages, event.payload];
  }

  if (event.type === "message") {
    return [
      ...input.messages.map((message) =>
        message.type === "confirm" ? { ...message, emphasis: "muted" as const } : message
      ),
      event.payload,
    ];
  }

  return input.messages;
}

function formatMessageTimestamp(message: DigitalEmployeeChatMessage) {
  if (message.type === "user" || typeof message.timestamp !== "string") {
    return null;
  }

  const parsedTime = Date.parse(message.timestamp);
  if (Number.isNaN(parsedTime)) {
    return null;
  }

  return formatDistanceToNow(parsedTime, {
    addSuffix: true,
    locale: zhCN,
  });
}

function badgeClassName(message: DigitalEmployeeChatMessage) {
  if (message.emphasis === "muted") {
    return "bg-slate-100 text-slate-500";
  }

  if (message.emphasis === "danger" || message.type === "error") {
    return "bg-red-100 text-red-700";
  }

  if (message.emphasis === "attention" || message.type === "confirm") {
    return "bg-amber-100 text-amber-800";
  }

  return "bg-slate-100 text-slate-700";
}

function rowClassName(message: DigitalEmployeeChatMessage) {
  if (message.type === "user") {
    return "flex justify-end";
  }

  if (message.emphasis === "muted") {
    return "flex justify-start opacity-70";
  }

  return "flex justify-start";
}

function bubbleClassName(message: DigitalEmployeeChatMessage) {
  if (message.type === "user") {
    return "ml-auto max-w-[85%] rounded-2xl bg-blue-600 px-4 py-3 text-sm text-white";
  }

  if (message.emphasis === "muted") {
    return "max-w-[85%] rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500";
  }

  if (message.type === "assistant") {
    return "max-w-[85%] rounded-2xl border bg-white px-4 py-3 text-sm text-slate-900";
  }

  if (message.type === "error") {
    return "max-w-[85%] rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800";
  }

  if (message.emphasis === "attention" || message.type === "confirm") {
    return "max-w-[85%] rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-slate-900 shadow-sm ring-1 ring-amber-100";
  }

  if (message.type === "background_event") {
    return "max-w-[85%] rounded-2xl border border-dashed border-slate-200 bg-white/70 px-4 py-3 text-sm text-slate-700";
  }

  return "max-w-[85%] rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900";
}

function titleClassName(message: DigitalEmployeeChatMessage) {
  if (message.type === "user") {
    return "font-medium text-white";
  }

  if (message.emphasis === "muted") {
    return "font-medium text-slate-500";
  }

  if (message.type === "background_event") {
    return "font-medium text-slate-700";
  }

  if (message.type === "error") {
    return "font-medium text-red-900";
  }

  return "font-medium text-slate-900";
}

function contentClassName(message: DigitalEmployeeChatMessage) {
  if (message.type === "user") {
    return "leading-6 text-white/95";
  }

  if (message.emphasis === "muted") {
    return "leading-6 text-slate-500";
  }

  if (message.type === "background_event") {
    return "leading-6 text-slate-600";
  }

  return "leading-6 text-current";
}

function detailsClassName(message: DigitalEmployeeChatMessage) {
  if (message.type === "user") {
    return "mt-2 space-y-1 text-xs text-white/80";
  }

  if (message.emphasis === "muted") {
    return "mt-2 space-y-1 text-xs text-slate-400";
  }

  if (message.type === "background_event") {
    return "mt-2 space-y-1 text-xs text-slate-500";
  }

  return "mt-2 space-y-1 text-xs text-muted-foreground";
}

export {
  badgeClassName,
  bubbleClassName,
  contentClassName,
  detailsClassName,
  formatMessageTimestamp,
  rowClassName,
  titleClassName,
};

export function DigitalEmployeeChat({
  employeeId,
  employeeName,
  employeeStatus = "active",
  identity,
  responsibilities = [],
  initialMessages = [],
}: DigitalEmployeeChatProps) {
  const abortControllerRef = useRef<AbortController | null>(null);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [streamingAssistantId, setStreamingAssistantId] = useState<string | null>(null);
  const [error, setError] = useState<DigitalEmployeeChatFailureState | null>(null);
  const [messages, setMessages] = useState<DigitalEmployeeChatMessage[]>(
    initialMessages.length > 0
      ? initialMessages
      : [
          {
            id: "welcome",
            type: "assistant",
            title: "你好，我已进入协作状态",
            content: "你可以直接告诉我新的工作事项，或继续跟进之前的安排。",
          },
        ]
  );
  const headerSummary = useMemo(
    () =>
      buildDigitalEmployeeChatHeaderSummary({
        identity,
        responsibilities,
      }),
    [identity, responsibilities]
  );
  const pendingConfirmation = useMemo(
    () => resolveDigitalEmployeePendingConfirmation(messages),
    [messages]
  );

  const statusBanner = useMemo(
    () =>
      buildDigitalEmployeeChatStatusBanner({
        latestBackgroundEvent: resolveDigitalEmployeeLatestBackgroundEvent(messages),
        pendingConfirmation,
        error,
      }),
    [error, messages, pendingConfirmation]
  );

  const suggestedReplies = useMemo(
    () =>
      buildDigitalEmployeeSuggestedReplies({
        pendingConfirmation,
      }),
    [pendingConfirmation]
  );

  async function submitMessage(requestMessage: string) {
    const pendingUserMessage = buildPendingUserChatMessage(requestMessage);
    const pendingAssistantMessage = buildPendingAssistantChatMessage();
    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    setMessages((current) => [
      ...current.map((item) =>
        item.type === "confirm" ? { ...item, emphasis: "muted" as const } : item
      ),
      pendingUserMessage,
      pendingAssistantMessage,
    ]);
    setStreamingAssistantId(pendingAssistantMessage.id);
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch(`/api/digital-employees/${employeeId}/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        signal: abortController.signal,
        body: JSON.stringify({ message: requestMessage }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw buildDigitalEmployeeChatFailureState({
          employeeId,
          payload: data,
        });
      }

      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      if (reader) {
        while (true) {
          const { value, done } = await reader.read();
          if (done) {
            break;
          }

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            const trimmedLine = line.trim();
            if (!trimmedLine) continue;

            const event = JSON.parse(trimmedLine) as DigitalEmployeeChatStreamEvent;

            if (event.type === "error") {
              throw buildDigitalEmployeeChatFailureState({
                employeeId,
                payload: {
                  error: event.payload.error,
                  runId: event.payload.runId ?? undefined,
                },
              });
            }

            if (event.type === "done") {
              setMessages((current) =>
                applyDigitalEmployeeStreamDone({
                  messages: current,
                })
              );
              continue;
            }

            setMessages((current) =>
              applyDigitalEmployeeStreamEvent({
                messages: current,
                event,
                assistantMessageId: pendingAssistantMessage.id,
              })
            );
          }
        }

        const trailingLine = buffer.trim();
        if (trailingLine) {
          const event = JSON.parse(trailingLine) as DigitalEmployeeChatStreamEvent;

          if (event.type === "error") {
            throw buildDigitalEmployeeChatFailureState({
              employeeId,
              payload: {
                error: event.payload.error,
                runId: event.payload.runId ?? undefined,
              },
            });
          }

          if (event.type !== "done") {
            setMessages((current) =>
              applyDigitalEmployeeStreamEvent({
                messages: current,
                event,
                assistantMessageId: pendingAssistantMessage.id,
              })
            );
          } else {
            setMessages((current) =>
              applyDigitalEmployeeStreamDone({
                messages: current,
              })
            );
          }
        }
      }

      return "success" as const;
    } catch (submitError) {
      if (isDigitalEmployeeAbortError(submitError)) {
        setMessages((current) =>
          applyDigitalEmployeeAbort({
            messages: current,
            assistantMessageId: pendingAssistantMessage.id,
          })
        );
        setStreamingAssistantId(null);
        return "aborted" as const;
      }

      const failureState =
        typeof submitError === "object" &&
        submitError !== null &&
        "message" in submitError
          ? (submitError as DigitalEmployeeChatFailureState)
          : {
              message: "发送失败，请稍后重试",
              failureRunHref: null,
            };
      setError(failureState);
      setMessages((current) => [
        ...current.filter((message) => message.id !== pendingAssistantMessage.id),
        {
          id: `error-${crypto.randomUUID()}`,
          type: "error",
          badge: "错误",
          title: "这次处理失败了",
          content: failureState.message,
          emphasis: "danger",
          details: failureState.failureRunHref ? ["可前往运行记录查看失败详情"] : [],
        },
      ]);
      setStreamingAssistantId(null);
      return "failed" as const;
    } finally {
      abortControllerRef.current = null;
      setSubmitting(false);
      if (!abortController.signal.aborted) {
        setStreamingAssistantId(null);
      }
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const requestMessage = message.trim();
    if (!requestMessage) return;

    setMessage("");
    const result = await submitMessage(requestMessage);
    if (result === "failed") {
      setMessage(requestMessage);
    }
  }

  async function handleSuggestedReply(reply: string) {
    if (submitting) return;

    setMessage("");
    const result = await submitMessage(reply);
    if (result === "failed" && message.trim().length === 0) {
      setMessage(reply);
    }
  }

  function handleAbort() {
    abortControllerRef.current?.abort();
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border bg-white px-5 py-4">
        <div className="flex items-center gap-2">
          <h1 className="text-xl font-semibold">{employeeName}</h1>
          <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-800">
            {employeeStatus}
          </span>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">{headerSummary}</p>
      </div>

      {statusBanner ? (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            statusBanner.tone === "attention"
              ? "border-amber-200 bg-amber-50 text-amber-900"
              : statusBanner.tone === "danger"
                ? "border-red-200 bg-red-50 text-red-800"
                : "border-slate-200 bg-slate-50 text-slate-700"
          }`}
        >
          {statusBanner.text}
        </div>
      ) : null}

      <div className="space-y-3 rounded-2xl border bg-slate-50 px-4 py-5">
        {messages.map((item) => (
          <div key={item.id} className={rowClassName(item)}>
            <div className={bubbleClassName(item)}>
              {item.badge ? (
                <div className="mb-2 flex items-center gap-2">
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${badgeClassName(item)}`}>
                    {item.badge}
                  </span>
                  {formatMessageTimestamp(item) ? (
                    <span className="text-[11px] text-slate-400">
                      {formatMessageTimestamp(item)}
                    </span>
                  ) : null}
                </div>
              ) : null}
              {item.title ? <div className={titleClassName(item)}>{item.title}</div> : null}
              <div className={`${item.title ? "mt-1.5 " : ""}${contentClassName(item)}`}>
                {item.content}
              </div>
              {item.details?.length ? (
                <div className={detailsClassName(item)}>
                  {item.details.map((detail) => (
                    <div key={detail}>{detail}</div>
                  ))}
                </div>
              ) : null}
              {isStreamingDigitalEmployeeAssistant({
                message: item,
                streamingAssistantId,
              }) ? (
                <div className="mt-2 flex items-center gap-2 text-xs text-slate-400">
                  <span>正在输入</span>
                  <span className="flex items-center gap-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-slate-300" />
                    <span className="h-1.5 w-1.5 rounded-full bg-slate-300" />
                    <span className="h-1.5 w-1.5 rounded-full bg-slate-300" />
                  </span>
                </div>
              ) : null}
            </div>
          </div>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="space-y-3 rounded-2xl border bg-white p-4">
        {suggestedReplies.length > 0 ? (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">
              当前待确认事项：{pendingConfirmation?.title ?? "待确认事项"}。你也可以直接使用下面这些自然语言继续：
            </p>
            <div className="flex flex-wrap gap-2">
              {suggestedReplies.map((reply) => (
                <button
                  key={reply}
                  type="button"
                  onClick={() => void handleSuggestedReply(reply)}
                  disabled={submitting}
                  className="rounded-full border px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                >
                  {reply}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={4}
          placeholder="继续和这个数字员工协作，例如：改成晚上 9 点，或者帮我新建一个周报任务"
          className="w-full rounded-xl border px-3 py-2 text-sm"
        />

        <div className="flex items-center justify-between gap-4">
          <p className="text-xs text-muted-foreground">
            {suggestedReplies.length > 0
              ? "当前仍有待确认事项，但你也可以继续输入新话题。"
              : "你可以直接提新问题，或继续跟进之前的事项。"}
          </p>
          <button
            type={submitting ? "button" : "submit"}
            onClick={submitting ? handleAbort : undefined}
            disabled={!submitting && !message.trim()}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "停止" : "发送"}
          </button>
        </div>
      </form>
    </div>
  );
}
