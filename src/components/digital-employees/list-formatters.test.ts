import { describe, expect, it } from "bun:test";
import {
  buildRunAuditEventLink,
  buildRunAuditEventBadges,
  buildRunDetailSections,
  formatRunAuditEventLabel,
  formatRunAuditEventSummary,
  formatTaskAudience,
  formatTaskLastRunStatus,
  formatTaskRunTimestamp,
  formatTaskSchedule,
} from "@/components/digital-employees/list-formatters";
import { resolveDigitalEmployeeMemorySourceQuickView } from "@/lib/digital-employees/memory-views";

describe("digital employee list formatters", () => {
  it("formats task schedule from structured config", () => {
    expect(
      formatTaskSchedule({
        scheduleType: "daily",
        scheduleConfig: {
          expression: "daily@00:00",
        },
      })
    ).toBe("daily@00:00");
  });

  it("formats legacy cron-like task schedules into the canonical display format", () => {
    expect(
      formatTaskSchedule({
        scheduleType: "custom",
        scheduleConfig: {
          expression: "0 23 * * *",
        },
      })
    ).toBe("daily@23:00");
  });

  it("formats task audiences with localized labels", () => {
    expect(formatTaskAudience(["boss", "team_lead"])).toBe("老板、team_lead");
  });

  it("builds run detail sections for task payloads", () => {
    const sections = buildRunDetailSections({
      draftType: "task_delegation",
      resultPayload: {
        taskType: "scheduled_insight_report",
        schedule: "daily@00:00",
        targetAudience: ["boss"],
        deliveryChannel: "email",
      },
    });

    expect(sections).toEqual([
      { label: "任务类型", value: "scheduled_insight_report" },
      { label: "调度", value: "daily@00:00" },
      { label: "发送对象", value: "老板" },
      { label: "发送渠道", value: "email" },
    ]);
  });

  it("includes delivery metadata in run detail sections when a task was delivered", () => {
    const sections = buildRunDetailSections({
      draftType: "task_delegation",
      resultPayload: {
        taskType: "scheduled_insight_report",
        schedule: "daily@00:00",
        targetAudience: ["boss"],
        deliveryChannel: "email",
        deliveredAt: "2026-03-21T09:30:00.000Z",
        deliveryId: "delivery_1",
      },
    });

    expect(sections).toEqual([
      { label: "任务类型", value: "scheduled_insight_report" },
      { label: "调度", value: "daily@00:00" },
      { label: "发送对象", value: "老板" },
      { label: "发送渠道", value: "email" },
      { label: "发送时间", value: "2026-03-21 09:30" },
      { label: "投递编号", value: "delivery_1" },
    ]);
  });

  it("normalizes legacy cron-like schedules in run detail sections", () => {
    const sections = buildRunDetailSections({
      draftType: "task_delegation",
      resultPayload: {
        taskType: "scheduled_insight_report",
        schedule: "0 23 * * *",
        targetAudience: ["boss"],
        deliveryChannel: "email",
      },
    });

    expect(sections[1]).toEqual({ label: "调度", value: "daily@23:00" });
  });

  it("builds run detail sections for persona update payloads", () => {
    const sections = buildRunDetailSections({
      draftType: "identity_update",
      resultPayload: {
        patch: {
          identity: "组织运营观察员",
          focusAreas: ["组织趋势"],
        },
      },
    });

    expect(sections).toEqual([
      { label: "身份", value: "组织运营观察员" },
      { label: "关注重点", value: "组织趋势" },
    ]);
  });

  it("formats audit event labels and summaries for task and persona events", () => {
    expect(formatRunAuditEventLabel("task_created")).toBe("已创建长期任务");
    expect(formatRunAuditEventLabel("task_updated")).toBe("已更新长期任务");
    expect(formatRunAuditEventLabel("task_executed")).toBe("已按调度执行长期任务");
    expect(formatRunAuditEventLabel("tool_invoked")).toBe("已调用工具");
    expect(
      formatRunAuditEventLabel("tool_invoked", {
        runStatus: "draft_ready",
      })
    ).toBe("已声明工具需求");
    expect(formatRunAuditEventLabel("memory_written")).toBe("已写入长期记忆");
    expect(formatRunAuditEventLabel("memory_invalidated")).toBe(
      "已将长期记忆标记失效"
    );
    expect(formatRunAuditEventLabel("memory_reactivated")).toBe(
      "已恢复长期记忆有效状态"
    );
    expect(
      formatRunAuditEventSummary({
        eventType: "task_created",
        payload: {
          goal: "每天晚上12点给老板发团队洞察报告",
        },
      })
    ).toBe("每天晚上12点给老板发团队洞察报告");

    expect(
      formatRunAuditEventSummary({
        eventType: "employee_renamed",
        payload: {
          nextName: "组织观察助手",
        },
      })
    ).toBe("新名称：组织观察助手");

    expect(
      formatRunAuditEventSummary({
        eventType: "persona_updated",
        payload: {
          patch: {
            identity: "组织运营观察员",
          },
        },
      })
    ).toBe("身份更新为：组织运营观察员");

    expect(
      formatRunAuditEventSummary({
        eventType: "task_updated",
        payload: {
          taskId: "task_1",
          nextSchedule: "0 11 * * *",
        },
      })
    ).toBe("已改为：daily@11:00");

    expect(
      formatRunAuditEventSummary({
        eventType: "task_status_updated",
        payload: {
          nextStatus: "paused",
        },
      })
    ).toBe("状态：已暂停");

    expect(
      formatRunAuditEventSummary({
        eventType: "memory_written",
        payload: {
          summary: "系统已创建长期任务。",
        },
      })
    ).toBe("系统已创建长期任务。");

    expect(
      formatRunAuditEventSummary({
        eventType: "task_executed",
        payload: {
          goal: "每天 9 点给老板发送团队洞察",
        },
      })
    ).toBe("每天 9 点给老板发送团队洞察");

    expect(
      formatRunAuditEventSummary({
        eventType: "task_executed",
        payload: {
          goal: "每天 9 点给老板发送团队洞察",
          executionSource: "manual",
        },
      })
    ).toBe("手动执行 · 每天 9 点给老板发送团队洞察");

    expect(
      formatRunAuditEventSummary({
        eventType: "tool_invoked",
        payload: {
          toolKey: "task.create",
          goal: "每天晚上12点给老板发团队洞察报告",
        },
      })
    ).toBe("创建长期任务 · 每天晚上12点给老板发团队洞察报告");

    expect(
      formatRunAuditEventSummary({
        eventType: "execution_failed",
        payload: {
          errorMessage: "mail adapter unavailable",
        },
      })
    ).toBe("mail adapter unavailable");

    expect(
      formatRunAuditEventSummary({
        eventType: "execution_failed",
        payload: {
          action: "persona_update",
          errorMessage: "database unavailable",
        },
      })
    ).toBe("Persona 更新失败 · database unavailable");

    expect(
      formatRunAuditEventSummary({
        eventType: "execution_failed",
        payload: {
          action: "memory_invalidation",
          errorMessage: "database unavailable",
        },
      })
    ).toBe("长期记忆失效失败 · database unavailable");

    expect(
      formatRunAuditEventSummary({
        eventType: "execution_failed",
        payload: {
          action: "employee_rename",
          errorMessage: "database unavailable",
        },
      })
    ).toBe("数字员工名称更新失败 · database unavailable");

    expect(
      formatRunAuditEventSummary({
        eventType: "execution_failed",
        payload: {
          action: "task_create",
          errorMessage: "database unavailable",
        },
      })
    ).toBe("长期任务创建失败 · database unavailable");

    expect(
      formatRunAuditEventSummary({
        eventType: "execution_failed",
        payload: {
          action: "task_status_update",
          errorMessage: "database unavailable",
        },
      })
    ).toBe("任务状态更新失败 · database unavailable");

    expect(
      buildRunAuditEventBadges({
        eventType: "tool_invoked",
        payload: {
          toolKey: "email.send",
        },
      })
    ).toEqual([
      { label: "delivery_action", tone: "neutral" },
      { label: "high risk", tone: "warning" },
    ]);

    expect(
      buildRunAuditEventBadges({
        eventType: "memory_written",
        payload: {
          memoryType: "observation",
          sourceType: "runtime_recommendation",
        },
      })
    ).toEqual([
      { label: "观察记忆", tone: "neutral" },
      { label: "运行时推荐", tone: "neutral" },
    ]);

    expect(
      buildRunAuditEventBadges({
        eventType: "memory_invalidated",
        payload: {
          memoryId: "memory_1",
        },
      })
    ).toEqual([{ label: "已失效", tone: "warning" }]);
    expect(
      buildRunAuditEventBadges({
        eventType: "memory_reactivated",
        payload: {
          memoryId: "memory_1",
        },
      })
    ).toEqual([{ label: "已恢复有效", tone: "neutral" }]);

    expect(
      buildRunAuditEventBadges({
        eventType: "task_executed",
        payload: {
          executionSource: "manual",
        },
      })
    ).toEqual([{ label: "手动触发", tone: "neutral" }]);

    expect(
      buildRunAuditEventBadges({
        eventType: "execution_failed",
        payload: {
          executionSource: "scheduler",
        },
      })
    ).toEqual([
      { label: "调度触发", tone: "neutral" },
      { label: "执行失败", tone: "warning" },
    ]);

    expect(
      buildRunAuditEventBadges({
        eventType: "execution_failed",
        payload: {
          executionSource: "conversation",
        },
      })
    ).toEqual([
      { label: "对话触发", tone: "neutral" },
      { label: "执行失败", tone: "warning" },
    ]);

    expect(
      buildRunAuditEventBadges({
        eventType: "execution_failed",
        payload: {
          executionSource: "manual_governance",
          action: "task_schedule_update",
          errorMessage: "database unavailable",
        },
      })
    ).toEqual([
      { label: "任务治理", tone: "neutral" },
      { label: "页面治理", tone: "neutral" },
      { label: "执行失败", tone: "warning" },
    ]);

    expect(
      buildRunAuditEventBadges({
        eventType: "execution_failed",
        payload: {
          executionSource: "manual_governance",
          action: "employee_rename",
          errorMessage: "database unavailable",
        },
      })
    ).toEqual([
      { label: "名称治理", tone: "neutral" },
      { label: "页面治理", tone: "neutral" },
      { label: "执行失败", tone: "warning" },
    ]);

    expect(
      buildRunAuditEventBadges({
        eventType: "execution_failed",
        payload: {
          executionSource: "manual_governance",
          action: "task_create",
          errorMessage: "database unavailable",
        },
      })
    ).toEqual([
      { label: "任务治理", tone: "neutral" },
      { label: "页面治理", tone: "neutral" },
      { label: "执行失败", tone: "warning" },
    ]);

    expect(
      buildRunAuditEventBadges({
        eventType: "execution_failed",
        payload: {
          executionSource: "manual_governance",
          action: "task_status_update",
          errorMessage: "database unavailable",
        },
      })
    ).toEqual([
      { label: "任务治理", tone: "neutral" },
      { label: "页面治理", tone: "neutral" },
      { label: "执行失败", tone: "warning" },
    ]);

    expect(
      buildRunAuditEventBadges({
        eventType: "execution_failed",
        payload: {
          executionSource: "manual_governance",
          action: "memory_reactivation",
          errorMessage: "database unavailable",
        },
      })
    ).toEqual([
      { label: "记忆治理", tone: "neutral" },
      { label: "页面治理", tone: "neutral" },
      { label: "执行失败", tone: "warning" },
    ]);

    expect(
      buildRunAuditEventLink(
        {
          eventType: "memory_written",
          payload: {
            memoryId: "memory_1",
            summary: "系统已创建长期任务。",
            sourceType: "runtime_recommendation",
          },
        },
        "employee_1"
      )
    ).toEqual({
      href: "/console/digital-employees/employee_1/memories?view=runtime_recommendation&focusMemory=memory_1",
      label: "查看记忆",
    });

    expect(
      buildRunAuditEventLink(
        {
          eventType: "memory_invalidated",
          payload: {
            memoryId: "memory_2",
            summary: "系统已创建长期任务。",
            sourceType: "manual_governance",
          },
        },
        "employee_1"
      )
    ).toEqual({
      href: "/console/digital-employees/employee_1/memories?view=invalidated&focusMemory=memory_2",
      label: "查看记忆",
    });
    expect(
      buildRunAuditEventLink(
        {
          eventType: "memory_reactivated",
          payload: {
            memoryId: "memory_3",
            summary: "系统已恢复长期记忆。",
            sourceType: "manual_governance",
          },
        },
        "employee_1"
      )
    ).toEqual({
      href: "/console/digital-employees/employee_1/memories?view=manual_governance&focusMemory=memory_3",
      label: "查看记忆",
    });
  });

  it("resolves source-specific memory views", () => {
    expect(resolveDigitalEmployeeMemorySourceQuickView("runtime_recommendation")).toBe(
      "runtime_recommendation"
    );
    expect(resolveDigitalEmployeeMemorySourceQuickView("manual_governance")).toBe(
      "manual_governance"
    );
    expect(resolveDigitalEmployeeMemorySourceQuickView("manual_gov")).toBe(
      "recent"
    );
    expect(resolveDigitalEmployeeMemorySourceQuickView(null)).toBe("recent");
  });

  it("formats task scheduler timestamps for task cards", () => {
    expect(
      formatTaskRunTimestamp(new Date("2026-03-20T09:00:00.000Z"))
    ).toBe("2026-03-20 09:00");
    expect(formatTaskRunTimestamp(null)).toBe("未安排");
  });

  it("formats last run status into readable labels", () => {
    expect(formatTaskLastRunStatus("completed")).toBe("已完成");
    expect(formatTaskLastRunStatus("failed")).toBe("失败");
    expect(formatTaskLastRunStatus(null)).toBe("暂无记录");
  });
});
