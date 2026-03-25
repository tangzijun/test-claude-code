import { describe, expect, it } from "bun:test";
import {
  buildDigitalEmployeeTaskClearFocusHref,
  buildDigitalEmployeeTaskLatestRunHref,
  getDigitalEmployeeTaskLatestRunLinkLabel,
  buildMatchingFocusedDigitalEmployeeTaskViewHref,
  buildDigitalEmployeeTaskRunsHref,
  buildDigitalEmployeeTaskToolBadges,
  buildDigitalEmployeeTaskEmptyState,
  canResetDigitalEmployeeTaskFilters,
  filterDigitalEmployeeTasks,
  filterDigitalEmployeeTasksByAttentionKind,
  getFocusedDigitalEmployeeTaskNotice,
  getMatchingFocusedDigitalEmployeeTaskViewLabel,
  getDigitalEmployeeTaskAttentionOptions,
  getDigitalEmployeeTaskAttentionKind,
  getDigitalEmployeeTaskAttentionReason,
  getDigitalEmployeeTaskCurrentViewLabel,
  getDigitalEmployeeTaskLatestRunNote,
  getDigitalEmployeeTaskSummaryCardLabel,
  getDigitalEmployeeTaskQuickViewOptions,
  getDigitalEmployeeTaskSummaryCards,
  isAttentionDigitalEmployeeTask,
  isFocusedDigitalEmployeeTaskOutsideView,
  keepFocusedDigitalEmployeeTaskVisible,
  summarizeDigitalEmployeeTasks,
} from "@/components/digital-employees/digital-employee-task-list";
import {
  buildDigitalEmployeeTaskViewHref,
  resolveDigitalEmployeeTaskAttentionKind,
  resolveDigitalEmployeeTaskQuickView,
} from "@/lib/digital-employees/task-views";

const sampleTasks = [
  {
    id: "task_1",
    status: "active",
    taskType: "scheduled_insight_report",
    goal: "每天早上 9 点发送销售洞察",
    scheduleType: "daily",
    scheduleConfig: { expression: "daily@09:00" },
    targetAudience: ["boss"],
    deliveryChannel: "email",
    contentScope: ["org_summary"],
    toolRequirements: ["email.send"],
    nextRunAt: new Date("2026-03-21T09:00:00.000Z"),
    lastRunAt: new Date("2026-03-20T09:00:00.000Z"),
    lastRunStatus: "completed",
    createdAt: new Date("2026-03-20T00:00:00.000Z"),
  },
  {
    id: "task_2",
    status: "blocked",
    taskType: "scheduled_digest",
    goal: "每周同步团队摘要",
    scheduleType: "weekly",
    scheduleConfig: { expression: "weekly@10:00" },
    targetAudience: ["boss"],
    deliveryChannel: "email",
    contentScope: ["team"],
    toolRequirements: ["email.send"],
    nextRunAt: new Date("2026-03-19T10:00:00.000Z"),
    lastRunAt: new Date("2026-03-19T09:00:00.000Z"),
    lastRunStatus: "failed",
    createdAt: new Date("2026-03-19T00:00:00.000Z"),
  },
];

describe("digital employee task list helpers", () => {
  it("builds a compact task summary for the page header", () => {
    expect(summarizeDigitalEmployeeTasks(sampleTasks)).toEqual({
      total: 2,
      active: 1,
      attention: 1,
      upcomingRunAt: new Date("2026-03-21T09:00:00.000Z"),
    });
  });

  it("filters tasks by quick status views", () => {
    expect(filterDigitalEmployeeTasks(sampleTasks, "all")).toHaveLength(2);
    expect(filterDigitalEmployeeTasks(sampleTasks, "active").map((task) => task.id)).toEqual([
      "task_1",
    ]);
    expect(filterDigitalEmployeeTasks(sampleTasks, "blocked").map((task) => task.id)).toEqual([
      "task_2",
    ]);
    expect(
      filterDigitalEmployeeTasks(sampleTasks, "attention", new Date("2026-03-20T11:00:00.000Z")).map(
        (task) => task.id
      )
    ).toEqual(["task_2"]);
  });

  it("marks blocked, failed or overdue tasks as needing attention", () => {
    expect(
      isAttentionDigitalEmployeeTask(sampleTasks[0], new Date("2026-03-20T11:00:00.000Z"))
    ).toBe(false);
    expect(
      isAttentionDigitalEmployeeTask(sampleTasks[1], new Date("2026-03-20T11:00:00.000Z"))
    ).toBe(true);
  });

  it("classifies attention tasks by kind", () => {
    expect(
      getDigitalEmployeeTaskAttentionKind(
        sampleTasks[1],
        new Date("2026-03-20T11:00:00.000Z")
      )
    ).toBe("blocked");

    expect(
      getDigitalEmployeeTaskAttentionKind(
        {
          ...sampleTasks[0],
          lastRunStatus: "failed",
          nextRunAt: null,
        },
        new Date("2026-03-20T11:00:00.000Z")
      )
    ).toBe("failed");

    expect(
      getDigitalEmployeeTaskAttentionKind(
        {
          ...sampleTasks[0],
          nextRunAt: new Date("2026-03-20T08:00:00.000Z"),
        },
        new Date("2026-03-20T11:00:00.000Z")
      )
    ).toBe("overdue");
  });

  it("explains why a task needs attention", () => {
    expect(
      getDigitalEmployeeTaskAttentionReason(
        sampleTasks[1],
        new Date("2026-03-20T11:00:00.000Z")
      )
    ).toBe("任务当前处于 blocked 状态，且上次执行失败。");

    expect(
      getDigitalEmployeeTaskAttentionReason(
        {
          ...sampleTasks[0],
          nextRunAt: new Date("2026-03-20T08:00:00.000Z"),
        },
        new Date("2026-03-20T11:00:00.000Z")
      )
    ).toBe("任务已超过预定执行时间，建议检查调度执行情况。");
  });

  it("includes the latest execution error when a task failed recently", () => {
    expect(
      getDigitalEmployeeTaskAttentionReason({
        ...sampleTasks[0],
        lastRunStatus: "failed",
        latestRunError: "邮件通道暂时不可用",
      })
    ).toBe("上次执行失败：邮件通道暂时不可用。");

    expect(
      getDigitalEmployeeTaskAttentionReason({
        ...sampleTasks[1],
        latestRunError: "调度执行超时",
      })
    ).toBe("任务当前处于 blocked 状态，且上次执行失败：调度执行超时。");
  });

  it("builds summary cards that map to quick views", () => {
    const cards = getDigitalEmployeeTaskSummaryCards(
      summarizeDigitalEmployeeTasks(sampleTasks)
    );

    expect(cards.map((card) => card.quickView)).toEqual([
      "all",
      "active",
      "attention",
    ]);
    expect(cards[2]).toMatchObject({
      label: "需关注",
      value: "1",
    });
  });

  it("builds contextual task summary labels for active sub-views", () => {
    expect(getDigitalEmployeeTaskSummaryCardLabel("all", "all", "all")).toBe(
      "总任务数"
    );
    expect(
      getDigitalEmployeeTaskSummaryCardLabel("attention", "attention", "blocked")
    ).toBe("需关注 · 已阻塞");
    expect(
      getDigitalEmployeeTaskSummaryCardLabel("attention", "attention", "failed")
    ).toBe("需关注 · 执行失败");
  });

  it("builds task quick view options with counts", () => {
    expect(
      getDigitalEmployeeTaskQuickViewOptions(
        sampleTasks,
        new Date("2026-03-20T11:00:00.000Z")
      )
    ).toEqual([
      { value: "all", label: "全部任务", count: 2 },
      { value: "active", label: "进行中", count: 1 },
      { value: "attention", label: "需关注", count: 1 },
      { value: "paused", label: "已暂停", count: 0 },
      { value: "blocked", label: "已阻塞", count: 1 },
      { value: "archived", label: "已归档", count: 0 },
    ]);
  });

  it("builds a readable current task view label", () => {
    expect(getDigitalEmployeeTaskCurrentViewLabel("all", "all")).toBe(
      "全部任务"
    );
    expect(getDigitalEmployeeTaskCurrentViewLabel("active", "all")).toBe(
      "进行中"
    );
    expect(getDigitalEmployeeTaskCurrentViewLabel("attention", "blocked")).toBe(
      "需关注 · 已阻塞"
    );
  });

  it("builds contextual task empty states", () => {
    expect(buildDigitalEmployeeTaskEmptyState("attention", "blocked")).toEqual({
      title: "当前没有已阻塞任务",
      description: "处于阻塞状态的长期任务，会集中显示在这里。",
    });
    expect(buildDigitalEmployeeTaskEmptyState("archived", "all")).toEqual({
      title: "当前没有已归档任务",
      description: "已归档的长期任务，会集中显示在这里。",
    });
    expect(buildDigitalEmployeeTaskEmptyState("all", "all")).toEqual({
      title: "当前筛选条件下没有匹配的长期任务",
      description: "请调整筛选条件后再试。",
    });
  });

  it("detects when task filters can be reset back to all", () => {
    expect(canResetDigitalEmployeeTaskFilters("all", "all")).toBe(false);
    expect(canResetDigitalEmployeeTaskFilters("active", "all")).toBe(true);
    expect(canResetDigitalEmployeeTaskFilters("attention", "failed")).toBe(
      true
    );
  });

  it("filters attention tasks by attention kind", () => {
    expect(
      filterDigitalEmployeeTasksByAttentionKind(
        sampleTasks,
        "blocked",
        new Date("2026-03-20T11:00:00.000Z")
      ).map((task) => task.id)
    ).toEqual(["task_2"]);
  });

  it("builds task attention options with counts", () => {
    expect(
      getDigitalEmployeeTaskAttentionOptions(
        sampleTasks,
        new Date("2026-03-20T11:00:00.000Z")
      )
    ).toEqual([
      { value: "all", label: "全部原因", count: 1 },
      { value: "blocked", label: "已阻塞", count: 1 },
      { value: "failed", label: "执行失败", count: 0 },
      { value: "overdue", label: "已逾期", count: 0 },
    ]);
  });

  it("builds readable tool badges for task requirements", () => {
    expect(buildDigitalEmployeeTaskToolBadges(["email.send", "task.execute"])).toEqual([
      {
        label: "发送邮件",
        tone: "warning",
      },
      {
        label: "执行长期任务调度运行",
        tone: "neutral",
      },
    ]);
  });

  it("prefers latest run errors over summaries for failed tasks", () => {
    expect(
      getDigitalEmployeeTaskLatestRunNote({
        lastRunStatus: "failed",
        latestRunError: "mail adapter unavailable",
        latestRunSummary: "长期任务执行失败",
        latestRunTriggerType: "event_run",
      })
    ).toBe("手动触发 · mail adapter unavailable");

    expect(
      getDigitalEmployeeTaskLatestRunNote({
        lastRunStatus: "completed",
        latestRunError: null,
        latestRunSummary: "长期任务已手动执行",
        latestRunTriggerType: "task_run",
      })
    ).toBe("调度触发 · 长期任务已手动执行");

    expect(
      getDigitalEmployeeTaskLatestRunNote({
        lastRunStatus: "completed",
        latestRunError: null,
        latestRunSummary: "长期任务已通过邮件发送",
        latestRunTriggerType: "task_run",
        latestRunResultPayload: {
          deliveryChannel: "email",
          deliveredAt: "2026-03-21T09:30:00.000Z",
          deliveryId: "delivery_1",
        },
      })
    ).toBe("调度触发 · 邮件已发送于 2026-03-21 09:30");
  });

  it("builds a related runs href for each task", () => {
    expect(buildDigitalEmployeeTaskRunsHref("employee_1", "task_1")).toBe(
      "/console/digital-employees/employee_1/runs?taskId=task_1"
    );
    expect(
      buildDigitalEmployeeTaskLatestRunHref(
        "employee_1",
        "task_1",
        "run_1",
        "completed"
      )
    ).toBe(
      "/console/digital-employees/employee_1/runs?taskId=task_1&focusRun=run_1"
    );
    expect(
      buildDigitalEmployeeTaskLatestRunHref(
        "employee_1",
        "task_1",
        "run_failed_1",
        "failed"
      )
    ).toBe(
      "/console/digital-employees/employee_1/runs?view=attention&attentionKind=failed&taskId=task_1&focusRun=run_failed_1"
    );
    expect(
      buildDigitalEmployeeTaskLatestRunHref("employee_1", "task_1", null, "completed")
    ).toBeNull();
  });

  it("builds a contextual latest run link label", () => {
    expect(
      getDigitalEmployeeTaskLatestRunLinkLabel({
        lastRunStatus: "failed",
      })
    ).toBe("查看失败运行");

    expect(
      getDigitalEmployeeTaskLatestRunLinkLabel({
        lastRunStatus: "completed",
      })
    ).toBe("查看最近运行");
  });

  it("builds readable focus notices for task-scoped views", () => {
    expect(getFocusedDigitalEmployeeTaskNotice(null)).toBeNull();
    expect(getFocusedDigitalEmployeeTaskNotice("task_1")).toBe(
      "已聚焦来源任务 · task_1"
    );
    expect(
      getFocusedDigitalEmployeeTaskNotice("task_1", "每天早上 9 点发送销售洞察")
    ).toBe("已聚焦来源任务 · 每天早上 9 点发送销售洞察");
  });

  it("keeps a focused task visible when the current view would filter it out", () => {
    expect(
      keepFocusedDigitalEmployeeTaskVisible(sampleTasks, [sampleTasks[1]], "task_1").map(
        (task) => task.id
      )
    ).toEqual(["task_1", "task_2"]);
  });

  it("detects when a focused task falls outside the current task view", () => {
    expect(isFocusedDigitalEmployeeTaskOutsideView([sampleTasks[0]], "task_2")).toBe(
      true
    );
    expect(isFocusedDigitalEmployeeTaskOutsideView([sampleTasks[0]], "task_1")).toBe(
      false
    );
  });

  it("builds a clear-focus href while preserving the current task view", () => {
    expect(
      buildDigitalEmployeeTaskClearFocusHref(
        "/console/digital-employees/employee_1/tasks",
        new URLSearchParams("view=attention&attentionKind=blocked&focusTask=task_2"),
        "attention",
        "blocked"
      )
    ).toBe(
      "/console/digital-employees/employee_1/tasks?view=attention&attentionKind=blocked"
    );
  });

  it("builds a matching task view label and href for focused tasks", () => {
    expect(
      getMatchingFocusedDigitalEmployeeTaskViewLabel(
        sampleTasks[1],
        new Date("2026-03-20T11:00:00.000Z")
      )
    ).toBe("需关注 · 已阻塞");
    expect(
      buildMatchingFocusedDigitalEmployeeTaskViewHref(
        "/console/digital-employees/employee_1/tasks",
        new URLSearchParams("view=all&focusTask=task_2"),
        sampleTasks[1],
        "task_2",
        new Date("2026-03-20T11:00:00.000Z")
      )
    ).toBe(
      "/console/digital-employees/employee_1/tasks?view=attention&focusTask=task_2&attentionKind=blocked"
    );
  });

  it("resolves task views and builds stable task view urls", () => {
    expect(resolveDigitalEmployeeTaskQuickView("attention")).toBe("attention");
    expect(resolveDigitalEmployeeTaskQuickView("nope")).toBe("all");
    expect(resolveDigitalEmployeeTaskAttentionKind("blocked")).toBe("blocked");
    expect(resolveDigitalEmployeeTaskAttentionKind("nope")).toBe("all");

    expect(
      buildDigitalEmployeeTaskViewHref(
        "/console/digital-employees/demo/tasks",
        new URLSearchParams("view=attention&attentionKind=failed"),
        "attention",
        "blocked"
      )
    ).toBe(
      "/console/digital-employees/demo/tasks?view=attention&attentionKind=blocked"
    );

    expect(
      buildDigitalEmployeeTaskViewHref(
        "/console/digital-employees/demo/tasks",
        new URLSearchParams("view=attention&attentionKind=failed"),
        "all"
      )
    ).toBe("/console/digital-employees/demo/tasks");
  });
});
