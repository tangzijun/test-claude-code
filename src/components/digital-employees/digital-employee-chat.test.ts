import { describe, expect, it } from "bun:test";
import {
  applyDigitalEmployeeAbort,
  applyDigitalEmployeeStreamDone,
  applyDigitalEmployeeStreamEvent,
  badgeClassName,
  buildPendingAssistantChatMessage,
  buildPendingUserChatMessage,
  buildDigitalEmployeeChatFailureState,
  buildDigitalEmployeeChatHeaderSummary,
  buildDigitalEmployeeChatMessages,
  buildDigitalEmployeeChatStatusBanner,
  buildDigitalEmployeeSuggestedReplies,
  bubbleClassName,
  contentClassName,
  detailsClassName,
  formatMessageTimestamp,
  isStreamingDigitalEmployeeAssistant,
  parseDigitalEmployeeStreamEvents,
  rowClassName,
  titleClassName,
} from "@/components/digital-employees/digital-employee-chat";
import {
  buildDigitalEmployeeBackgroundEventMessage,
  buildDigitalEmployeeConversationSummary,
  resolveDigitalEmployeeLatestBackgroundEvent,
  resolveDigitalEmployeePendingConfirmation,
} from "@/lib/digital-employees/chat-messages";

describe("digital employee chat helpers", () => {
  it("builds a failed run link when chat returns a persisted failed run id", () => {
    expect(
      buildDigitalEmployeeChatFailureState({
        employeeId: "employee_1",
        payload: {
          error: "llm gateway unavailable",
          runId: "run_failed_1",
        },
      })
    ).toEqual({
      message: "llm gateway unavailable",
      failureRunHref:
        "/console/digital-employees/employee_1/runs?view=attention&attentionKind=failed&focusRun=run_failed_1",
    });
  });

  it("falls back to the default chat failure message without a failed run id", () => {
    expect(
      buildDigitalEmployeeChatFailureState({
        employeeId: "employee_1",
        payload: null,
      })
    ).toEqual({
      message: "对话失败",
      failureRunHref: null,
    });
  });

  it("builds a compact header summary from identity and responsibilities", () => {
    expect(
      buildDigitalEmployeeChatHeaderSummary({
        identity: "组织运营观察员",
        responsibilities: ["汇总组织状态", "追踪关键动作"],
      })
    ).toBe("组织运营观察员 · 汇总组织状态、追踪关键动作");
  });

  it("builds an attention banner when a task draft is still pending confirmation", () => {
    expect(
      buildDigitalEmployeeChatStatusBanner({
        pendingConfirmation: {
          title: "长期任务草稿仍待补充或确认",
          content: "回复“确认创建”继续。",
          suggestedReplies: ["确认创建", "取消", "改成晚上9点"],
        },
      })
    ).toEqual({
      tone: "attention",
      text: "当前有 1 个待确认事项：长期任务草稿仍待补充或确认。",
    });
  });

  it("prefers showing the latest background event when there is no pending confirmation", () => {
    expect(
      buildDigitalEmployeeChatStatusBanner({
        latestBackgroundEvent: {
          title: "长期任务已执行",
          content: "日报已发送",
        },
      })
    ).toEqual({
      tone: "neutral",
      text: "最近有新的后台结果：长期任务已执行。",
    });
  });

  it("maps one chat result into a long-form message stream", () => {
    const messages = buildDigitalEmployeeChatMessages({
      requestMessage: "每天晚上12点给老板发团队洞察报告",
      result: {
        truthState: {
          state: "未完成",
          reason: "长期任务草稿尚未满足执行条件",
        },
        run: {
          resultSummary: "长期任务草稿尚未满足执行条件",
        },
        taskDraft: {
          operation: "create",
          goal: "每天晚上12点给老板发团队洞察报告",
          schedule: "0 0 * * *",
          targetAudience: ["boss"],
          deliveryChannel: "email",
          toolRequirements: ["email.send"],
          missingFields: ["老板邮箱"],
          readyToExecute: false,
        },
      },
    });

    expect(messages.map((message) => message.type)).toEqual(["user", "assistant", "confirm"]);
    expect(messages[1]).toEqual(
      expect.objectContaining({
        type: "assistant",
        title: "我已理解你的请求",
      })
    );
    expect(messages[2]).toEqual(
      expect.objectContaining({
        type: "confirm",
        badge: "确认",
        title: "已生成长期任务草稿",
      })
    );
  });

  it("builds lightweight suggested replies for pending confirmation", () => {
    expect(
      buildDigitalEmployeeSuggestedReplies({
        pendingConfirmation: {
          title: "已生成长期任务草稿",
          content: "回复“确认创建”继续。",
          suggestedReplies: ["确认创建", "取消", "改成晚上9点"],
        },
      })
    ).toEqual(["确认创建", "取消", "改成晚上9点"]);
  });

  it("maps externally delivered execution results into tool result messages", () => {
    const messages = buildDigitalEmployeeChatMessages({
      requestMessage: "现在给老板发一条提醒消息",
      result: {
        truthState: {
          state: "已执行",
          reason: "系统已完成外部动作执行",
        },
        run: {
          resultSummary: "消息已发送给老板",
          resultPayload: {
            toolKey: "email.send",
            deliveryChannel: "email",
          },
        },
        executionResult: {
          summary: "消息已发送给老板",
          effectType: "external_delivered",
          payload: {
            toolKey: "email.send",
            deliveryChannel: "email",
          },
        },
      },
    });

    expect(messages.map((message) => message.type)).toEqual(["user", "assistant", "tool_result"]);
    expect(messages[2]).toEqual(
      expect.objectContaining({
        type: "tool_result",
        badge: "工具",
        title: "已完成外部动作",
        content: "消息已发送给老板",
        details: expect.arrayContaining(["工具：发送邮件"]),
      })
    );
  });

  it("builds a recent conversation summary from persisted chat messages", () => {
    expect(
      buildDigitalEmployeeConversationSummary([
        {
          type: "user",
          content: "把日报改到晚上9点",
        },
        {
          type: "confirm",
          title: "已生成长期任务草稿",
          content: "回复“确认创建”继续，回复“取消”放弃。",
        },
      ])
    ).toBe(
      "用户：把日报改到晚上9点\n系统：已生成长期任务草稿：回复“确认创建”继续，回复“取消”放弃。"
    );
  });

  it("resolves the latest active confirmation from message history", () => {
    expect(
      resolveDigitalEmployeePendingConfirmation([
        {
          type: "confirm",
          title: "旧草稿",
          content: "已过期",
          emphasis: "muted",
        },
        {
          type: "confirm",
          title: "已生成长期任务草稿",
          content: "回复“确认创建”继续。",
        },
      ])
    ).toEqual({
      title: "已生成长期任务草稿",
      content: "回复“确认创建”继续。",
      suggestedReplies: ["确认创建", "取消", "改成晚上9点"],
    });
  });

  it("builds background event chat messages for task execution results", () => {
    expect(
      buildDigitalEmployeeBackgroundEventMessage({
        employeeId: "employee_1",
        runId: "run_1",
        title: "长期任务已执行",
        content: "长期任务已通过邮件发送",
        details: ["任务：每天晚上给老板发团队洞察"],
      })
    ).toEqual({
      id: expect.any(String),
      timestamp: expect.any(String),
      employeeId: "employee_1",
      runId: "run_1",
      role: "system",
      messageType: "background_event",
      title: "长期任务已执行",
      content: "长期任务已通过邮件发送",
      badge: "后台结果",
      emphasis: "default",
      details: ["任务：每天晚上给老板发团队洞察"],
    });
  });

  it("resolves the latest visible background event from message history", () => {
    expect(
      resolveDigitalEmployeeLatestBackgroundEvent([
        {
          type: "background_event",
          title: "旧后台结果",
          content: "旧结果",
          emphasis: "muted",
          timestamp: new Date().toISOString(),
        },
        {
          type: "background_event",
          title: "长期任务已执行",
          content: "日报已发送",
          timestamp: new Date().toISOString(),
        },
      ])
    ).toEqual({
      title: "长期任务已执行",
      content: "日报已发送",
    });
  });

  it("ignores stale background events when building the top status banner context", () => {
    expect(
      resolveDigitalEmployeeLatestBackgroundEvent([
        {
          type: "background_event",
          title: "很久以前的后台结果",
          content: "旧结果",
          timestamp: new Date(Date.now() - 1000 * 60 * 60 * 25).toISOString(),
        },
      ])
    ).toBeNull();
  });

  it("makes the active confirmation visually stronger than background events", () => {
    expect(
      bubbleClassName({
        id: "confirm_1",
        type: "confirm",
        content: "回复“确认创建”继续。",
        emphasis: "attention",
      })
    ).toContain("ring-1");

    expect(
      bubbleClassName({
        id: "event_1",
        type: "background_event",
        content: "长期任务已执行",
      })
    ).toContain("border-dashed");
  });

  it("weakens muted history messages in row and badge styles", () => {
    const mutedMessage = {
      id: "confirm_old",
      type: "confirm" as const,
      badge: "确认",
      content: "这是旧的确认消息",
      emphasis: "muted" as const,
    };

    expect(rowClassName(mutedMessage)).toContain("opacity-70");
    expect(bubbleClassName(mutedMessage)).toContain("text-slate-500");
    expect(badgeClassName(mutedMessage)).toContain("text-slate-500");
  });

  it("uses softer copy hierarchy for background events and muted history", () => {
    const backgroundEvent = {
      id: "event_1",
      type: "background_event" as const,
      title: "长期任务已执行",
      content: "日报已发送",
    };
    const mutedMessage = {
      id: "confirm_old",
      type: "confirm" as const,
      title: "旧草稿",
      content: "这是旧的确认消息",
      emphasis: "muted" as const,
    };

    expect(titleClassName(backgroundEvent)).toContain("text-slate-700");
    expect(contentClassName(backgroundEvent)).toContain("text-slate-600");
    expect(detailsClassName(backgroundEvent)).toContain("text-slate-500");

    expect(titleClassName(mutedMessage)).toContain("text-slate-500");
    expect(contentClassName(mutedMessage)).toContain("text-slate-500");
    expect(detailsClassName(mutedMessage)).toContain("text-slate-400");
  });

  it("formats lightweight relative timestamps for system messages only", () => {
    expect(
      formatMessageTimestamp({
        id: "event_1",
        type: "background_event",
        content: "日报已发送",
        timestamp: new Date(Date.now() - 1000 * 60 * 5).toISOString(),
      })
    ).toContain("前");

    expect(
      formatMessageTimestamp({
        id: "user_1",
        type: "user",
        content: "帮我发日报",
        timestamp: new Date().toISOString(),
      })
    ).toBeNull();
  });

  it("builds pending chat messages before the stream finishes", () => {
    expect(buildPendingUserChatMessage("你好")).toEqual(
      expect.objectContaining({
        type: "user",
        content: "你好",
      })
    );

    expect(buildPendingAssistantChatMessage()).toEqual(
      expect.objectContaining({
        type: "assistant",
        title: "我已理解你的请求",
        content: "",
      })
    );
  });

  it("parses line-delimited chat stream events", () => {
    expect(
      parseDigitalEmployeeStreamEvents(
        [
          JSON.stringify({
            type: "process",
            payload: { id: "process_1", type: "process", content: "正在整理", badge: "处理中" },
          }),
          JSON.stringify({
            type: "assistant_delta",
            payload: { messageId: "assistant_1", title: "我已理解你的请求", chunk: "你好" },
          }),
        ].join("\n")
      )
    ).toEqual([
      {
        type: "process",
        payload: { id: "process_1", type: "process", content: "正在整理", badge: "处理中" },
      },
      {
        type: "assistant_delta",
        payload: { messageId: "assistant_1", title: "我已理解你的请求", chunk: "你好" },
      },
    ]);
  });

  it("applies stream events by appending process messages and updating the streaming assistant", () => {
    const messages = [
      {
        id: "assistant_1",
        type: "assistant" as const,
        title: "我已理解你的请求",
        content: "",
      },
    ];

    const withProcess = applyDigitalEmployeeStreamEvent({
      messages,
      assistantMessageId: "assistant_1",
      event: {
        type: "process",
        payload: {
          id: "process_1",
          type: "process",
          badge: "处理中",
          content: "正在整理这次请求",
        },
      },
    });

    const withAssistantDelta = applyDigitalEmployeeStreamEvent({
      messages: withProcess,
      assistantMessageId: "assistant_1",
      event: {
        type: "assistant_delta",
        payload: {
          messageId: "assistant_1",
          title: "我已理解你的请求",
          chunk: "你好",
        },
      },
    });

    expect(withProcess).toHaveLength(2);
    expect(withAssistantDelta[0]).toEqual(
      expect.objectContaining({
        type: "assistant",
        content: "你好",
      })
    );
  });

  it("marks the streaming assistant as stopped when the user aborts the reply", () => {
    expect(
      applyDigitalEmployeeAbort({
        assistantMessageId: "assistant_1",
        messages: [
          {
            id: "assistant_1",
            type: "assistant",
            title: "我已理解你的请求",
            content: "我正在整理",
          },
        ],
      })
    ).toEqual([
      {
        id: "assistant_1",
        type: "assistant",
        title: "已停止本次回复",
        content: "我正在整理",
      },
    ]);
  });

  it("only marks the current assistant bubble as streaming", () => {
    expect(
      isStreamingDigitalEmployeeAssistant({
        streamingAssistantId: "assistant_1",
        message: {
          id: "assistant_1",
          type: "assistant",
          content: "正在整理",
        },
      })
    ).toBe(true);

    expect(
      isStreamingDigitalEmployeeAssistant({
        streamingAssistantId: "assistant_1",
        message: {
          id: "assistant_2",
          type: "assistant",
          content: "历史消息",
        },
      })
    ).toBe(false);
  });

  it("weakens process messages after the current stream finishes", () => {
    expect(
      applyDigitalEmployeeStreamDone({
        messages: [
          {
            id: "process_1",
            type: "process",
            badge: "处理中",
            content: "正在整理",
          },
          {
            id: "assistant_1",
            type: "assistant",
            content: "你好",
          },
        ],
      })
    ).toEqual([
      {
        id: "process_1",
        type: "process",
        badge: "处理中",
        content: "正在整理",
        emphasis: "muted",
      },
      {
        id: "assistant_1",
        type: "assistant",
        content: "你好",
      },
    ]);
  });
});
