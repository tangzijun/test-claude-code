import { buildDigitalEmployeeChatFeedback } from "@/components/digital-employees/chat-result";
import { findDigitalEmployeeToolDefinition } from "@/lib/digital-employees/tools/registry";

export type ChatResult = {
  truthState?: {
    state: string;
    reason: string;
  };
  run?: {
    resultSummary?: string | null;
    resultPayload?: Record<string, unknown> | null;
  };
  identityDraft?: {
    patch: {
      identity?: string;
      focusAreas?: string[];
    };
    readyToExecute?: boolean;
    missingFields?: string[];
  } | null;
  taskDraft?: {
    operation?: "create" | "update";
    goal: string;
    schedule: string | null;
    targetAudience: string[];
    deliveryChannel: string;
    toolRequirements?: string[];
    missingFields?: string[];
    readyToExecute?: boolean;
  } | null;
  executionResult?: {
    summary?: string;
    effectType?:
      | "read_only"
      | "draft_created"
      | "state_changed"
      | "external_delivered"
      | "no_effect";
    payload?: Record<string, unknown> | null;
  };
  chatMessages?: DigitalEmployeeChatMessage[];
};

export type DigitalEmployeeChatFailureState = {
  message: string;
  failureRunHref: string | null;
};

export type DigitalEmployeeChatMessage = {
  id: string;
  timestamp?: string;
  type:
    | "user"
    | "assistant"
    | "process"
    | "confirm"
    | "task_result"
    | "tool_result"
    | "background_event"
    | "error";
  title?: string;
  content: string;
  badge?: string;
  emphasis?: "default" | "attention" | "muted" | "danger";
  details?: string[];
};

export type DigitalEmployeeChatStreamEvent =
  | {
      type: "assistant_delta";
      payload: {
        messageId: string;
        title: string;
        chunk: string;
      };
    }
  | {
      type: "process";
      payload: DigitalEmployeeChatMessage;
    }
  | {
      type: "message";
      payload: DigitalEmployeeChatMessage;
    }
  | {
      type: "error";
      payload: {
        error: string;
        runId?: string | null;
      };
    }
  | {
      type: "done";
      payload: {
        runId?: string | null;
      };
    };

export type DigitalEmployeeChatStatusBanner = {
  tone: "neutral" | "attention" | "danger";
  text: string;
} | null;

export type DigitalEmployeePendingConfirmation = {
  title: string;
  content: string;
  suggestedReplies: string[];
} | null;

export type DigitalEmployeeLatestBackgroundEvent = {
  title: string;
  content: string;
} | null;

export function buildDigitalEmployeeChatFailureState(input: {
  employeeId: string;
  payload: { error?: string; runId?: string } | null;
}): DigitalEmployeeChatFailureState {
  return {
    message: input.payload?.error || "对话失败",
    failureRunHref:
      typeof input.payload?.runId === "string"
        ? `/console/digital-employees/${input.employeeId}/runs?view=attention&attentionKind=failed&focusRun=${input.payload.runId}`
        : null,
  };
}

export function buildDigitalEmployeeChatHeaderSummary(input: {
  identity?: string | null;
  responsibilities?: string[];
}) {
  const identity = input.identity?.trim();
  const responsibilities = (input.responsibilities ?? []).filter(Boolean);

  if (identity && responsibilities.length > 0) {
    return `${identity} · ${responsibilities.slice(0, 2).join("、")}`;
  }

  if (identity) {
    return identity;
  }

  if (responsibilities.length > 0) {
    return responsibilities.slice(0, 2).join("、");
  }

  return "持续协作中的数字员工";
}

export function buildDigitalEmployeeChatStatusBanner(input: {
  pendingConfirmation?: DigitalEmployeePendingConfirmation;
  latestBackgroundEvent?: DigitalEmployeeLatestBackgroundEvent;
  error?: DigitalEmployeeChatFailureState | null;
}): DigitalEmployeeChatStatusBanner {
  if (input.error) {
    return {
      tone: "danger",
      text: "最近一次处理失败，请查看错误并决定是否重试。",
    };
  }

  if (input.pendingConfirmation) {
    return {
      tone: "attention",
      text: `当前有 1 个待确认事项：${input.pendingConfirmation.title}。`,
    };
  }

  if (input.latestBackgroundEvent) {
    return {
      tone: "neutral",
      text: `最近有新的后台结果：${input.latestBackgroundEvent.title}。`,
    };
  }

  return {
    tone: "neutral",
    text: "当前协作正常，可继续发起新任务或跟进已有事项。",
  };
}

const BACKGROUND_EVENT_BANNER_WINDOW_MS = 1000 * 60 * 60 * 24;

function buildTaskDetails(result: ChatResult) {
  const details: string[] = [];
  if (result.taskDraft?.goal) {
    details.push(`目标：${result.taskDraft.goal}`);
  }
  if (result.taskDraft?.schedule) {
    details.push(`调度：${result.taskDraft.schedule}`);
  }
  if (result.taskDraft?.missingFields?.length) {
    details.push(`缺失信息：${result.taskDraft.missingFields.join("、")}`);
  }
  return details.slice(0, 2);
}

function buildIdentityDetails(result: ChatResult) {
  const details: string[] = [];
  if (result.identityDraft?.patch.identity) {
    details.push(`身份：${result.identityDraft.patch.identity}`);
  }
  if (result.identityDraft?.patch.focusAreas?.length) {
    details.push(`关注：${result.identityDraft.patch.focusAreas.join("、")}`);
  }
  if (result.identityDraft?.missingFields?.length) {
    details.push(`缺失信息：${result.identityDraft.missingFields.join("、")}`);
  }
  return details.slice(0, 2);
}

function buildToolResultDetails(result: ChatResult) {
  const payload = result.executionResult?.payload ?? result.run?.resultPayload ?? null;
  if (!payload) return [];

  const details: string[] = [];
  const toolKey =
    typeof payload.toolKey === "string"
      ? payload.toolKey
      : typeof payload.primaryToolKey === "string"
        ? payload.primaryToolKey
        : null;

  if (toolKey) {
    details.push(`工具：${findDigitalEmployeeToolDefinition(toolKey)?.purpose ?? toolKey}`);
  }

  if (typeof payload.deliveryChannel === "string") {
    details.push(`渠道：${payload.deliveryChannel}`);
  }

  return details.slice(0, 2);
}

export function resolveDigitalEmployeePendingConfirmation(
  messages: Array<Pick<DigitalEmployeeChatMessage, "type" | "title" | "content" | "emphasis">>
): DigitalEmployeePendingConfirmation {
  const latestConfirmation = [...messages]
    .reverse()
    .find((message) => message.type === "confirm" && message.emphasis !== "muted");

  if (!latestConfirmation) {
    return null;
  }

  const suggestedReplies =
    latestConfirmation.title?.includes("设定")
      ? ["确认更新", "取消", "改一下身份描述"]
      : ["确认创建", "取消", "改成晚上9点"];

  return {
    title: latestConfirmation.title ?? "待确认事项",
    content: latestConfirmation.content,
    suggestedReplies,
  };
}

export function resolveDigitalEmployeeLatestBackgroundEvent(
  messages: Array<
    Pick<DigitalEmployeeChatMessage, "type" | "title" | "content" | "emphasis" | "timestamp">
  >
): DigitalEmployeeLatestBackgroundEvent {
  const now = Date.now();
  const latestBackgroundEvent = [...messages]
    .reverse()
    .find(
      (message) =>
        message.type === "background_event" &&
        message.emphasis !== "muted" &&
        (typeof message.timestamp !== "string" ||
          Number.isNaN(Date.parse(message.timestamp)) ||
          now - Date.parse(message.timestamp) <= BACKGROUND_EVENT_BANNER_WINDOW_MS) &&
        typeof message.title === "string" &&
        message.title.trim().length > 0
    );

  if (!latestBackgroundEvent) {
    return null;
  }

  return {
    title: latestBackgroundEvent.title ?? "后台结果",
    content: latestBackgroundEvent.content,
  };
}

export function buildDigitalEmployeeSuggestedReplies(input: {
  pendingConfirmation?: DigitalEmployeePendingConfirmation;
}) {
  return input.pendingConfirmation?.suggestedReplies ?? [];
}

export function buildDigitalEmployeeChatMessages(input: {
  requestMessage: string;
  result: ChatResult;
}): DigitalEmployeeChatMessage[] {
  const timestamp = new Date().toISOString();
  const feedback = buildDigitalEmployeeChatFeedback(input.result);
  const assistantDescription = buildDigitalEmployeeAssistantDescription(input.result);

  const messages: DigitalEmployeeChatMessage[] = [
    {
      id: `user-${crypto.randomUUID()}`,
      timestamp,
      type: "user",
      content: input.requestMessage,
    },
    {
      id: `assistant-${crypto.randomUUID()}`,
      timestamp,
      type: "assistant",
      title: "我已理解你的请求",
      content: assistantDescription,
    },
  ];

  if (input.result.executionResult?.effectType === "external_delivered") {
    messages.push({
      id: `tool-${crypto.randomUUID()}`,
      timestamp,
      type: "tool_result",
      badge: "工具",
      title: "已完成外部动作",
      content:
        input.result.executionResult.summary ??
        input.result.run?.resultSummary ??
        input.result.truthState?.reason ??
        "系统已完成外部动作执行。",
      details: buildToolResultDetails(input.result),
    });

    return messages;
  }

  if (input.result.taskDraft) {
    const isPending = input.result.taskDraft.readyToExecute === false;
    messages.push({
      id: `task-${crypto.randomUUID()}`,
      timestamp,
      type: isPending ? "confirm" : "task_result",
      badge: isPending ? "确认" : "任务",
      title: isPending ? "已生成长期任务草稿" : feedback.title,
      content: isPending
        ? "回复“确认创建”继续，回复“取消”放弃，或直接告诉我你想怎么修改。"
        : feedback.description,
      emphasis: isPending ? "attention" : "default",
      details: buildTaskDetails(input.result),
    });
  } else if (input.result.identityDraft) {
    const isPending = input.result.identityDraft.readyToExecute === false;
    messages.push({
      id: `identity-${crypto.randomUUID()}`,
      timestamp,
      type: isPending ? "confirm" : "task_result",
      badge: isPending ? "确认" : "任务",
      title: isPending ? "已生成设定更新草稿" : feedback.title,
      content: isPending
        ? "回复“确认更新”继续，回复“取消”放弃，或直接告诉我需要怎么修改。"
        : feedback.description,
      emphasis: isPending ? "attention" : "default",
      details: buildIdentityDetails(input.result),
    });
  } else if (input.result.run?.resultSummary) {
    messages.push({
      id: `result-${crypto.randomUUID()}`,
      timestamp,
      type: "task_result",
      badge: "结果",
      title: feedback.title,
      content: feedback.description,
      details: feedback.sections.slice(0, 2).map((section) => `${section.label}：${section.value}`),
    });
  }

  return messages;
}

export function buildDigitalEmployeeAssistantDescription(result: ChatResult) {
  return (
    result.truthState?.reason ??
    result.executionResult?.summary ??
    result.run?.resultSummary ??
    "我已记录这次请求。"
  );
}

function chunkDigitalEmployeeAssistantContent(content: string, size = 24) {
  const chunks: string[] = [];

  for (let start = 0; start < content.length; start += size) {
    chunks.push(content.slice(start, start + size));
  }

  return chunks.length > 0 ? chunks : [content];
}

function buildDigitalEmployeeProcessMessages(result: ChatResult): DigitalEmployeeChatMessage[] {
  const timestamp = new Date().toISOString();
  const messages: DigitalEmployeeChatMessage[] = [];

  if (result.taskDraft) {
    messages.push({
      id: `process-${crypto.randomUUID()}`,
      timestamp,
      type: "process",
      badge: "处理中",
      title: "已识别为长期任务请求",
      content:
        result.taskDraft.readyToExecute === false
          ? "我正在整理长期任务草稿，并准备进入确认阶段。"
          : "我正在整理长期任务结果，并准备返回最终执行状态。",
    });
  } else if (result.identityDraft) {
    messages.push({
      id: `process-${crypto.randomUUID()}`,
      timestamp,
      type: "process",
      badge: "处理中",
      title: "已识别为设定更新请求",
      content:
        result.identityDraft.readyToExecute === false
          ? "我正在整理设定更新草稿，并准备进入确认阶段。"
          : "我正在整理设定更新结果。",
    });
  } else if (result.executionResult?.effectType === "external_delivered") {
    messages.push({
      id: `process-${crypto.randomUUID()}`,
      timestamp,
      type: "process",
      badge: "处理中",
      title: "已进入外部执行阶段",
      content: "我正在等待外部动作完成，并准备回传最终结果。",
    });
  } else {
    messages.push({
      id: `process-${crypto.randomUUID()}`,
      timestamp,
      type: "process",
      badge: "处理中",
      title: "已识别为普通对话请求",
      content: "我正在整理一条可直接发送给你的回复。",
    });
  }

  if (
    result.run?.resultSummary &&
    result.executionResult?.effectType !== "external_delivered"
  ) {
    messages.push({
      id: `process-${crypto.randomUUID()}`,
      timestamp,
      type: "process",
      badge: "处理中",
      title: "正在整理最终结果",
      content: "我会把这次处理收敛成一条清晰的结论，再继续回复你。",
    });
  }

  return messages;
}

export function buildDigitalEmployeeChatStreamEvents(input: {
  requestMessage: string;
  result: ChatResult;
}): DigitalEmployeeChatStreamEvent[] {
  const messages =
    input.result.chatMessages && input.result.chatMessages.length > 0
      ? input.result.chatMessages
      : buildDigitalEmployeeChatMessages(input);
  const assistantMessage =
    messages.find((message) => message.type === "assistant") ?? null;
  const followupMessages = messages.filter(
    (message) => message.type !== "user" && message.type !== "assistant"
  );

  const events: DigitalEmployeeChatStreamEvent[] = buildDigitalEmployeeProcessMessages(
    input.result
  ).map((message) => ({
    type: "process" as const,
    payload: message,
  }));

  if (assistantMessage) {
    for (const chunk of chunkDigitalEmployeeAssistantContent(assistantMessage.content)) {
      events.push({
        type: "assistant_delta",
        payload: {
          messageId: assistantMessage.id,
          title: assistantMessage.title ?? "我已理解你的请求",
          chunk,
        },
      });
    }
  }

  for (const message of followupMessages) {
    events.push({
      type: "message",
      payload: message,
    });
  }

  events.push({
    type: "done",
    payload: {
      runId: typeof input.result.run?.resultPayload?.runId === "string"
        ? input.result.run.resultPayload.runId
        : null,
    },
  });

  return events;
}

export function buildDigitalEmployeeConversationSummary(
  messages: Array<Pick<DigitalEmployeeChatMessage, "type" | "title" | "content">>,
  limitCount = 6
) {
  return messages
    .slice(-limitCount)
    .map((message) => {
      const speaker =
        message.type === "user"
          ? "用户"
          : message.type === "assistant"
            ? "数字员工"
            : "系统";
      const headline = message.title ? `${message.title}：` : "";
      return `${speaker}：${headline}${message.content}`;
    })
    .join("\n");
}

export function buildDigitalEmployeeBackgroundEventMessage(input: {
  employeeId: string;
  runId: string | null;
  title: string;
  content: string;
  details?: string[];
  emphasis?: "default" | "attention" | "muted" | "danger";
}) {
  return {
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    employeeId: input.employeeId,
    runId: input.runId,
    role: "system",
    messageType: "background_event",
    title: input.title,
    content: input.content,
    badge: "后台结果",
    emphasis: input.emphasis ?? "default",
    details: input.details ?? [],
  } as const;
}
