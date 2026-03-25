"use client";

import Link from "next/link";
import { format } from "date-fns";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  formatTaskAudience,
  formatTaskLastRunStatus,
  formatTaskRunTimestamp,
  formatTaskSchedule,
} from "@/components/digital-employees/list-formatters";
import { DigitalEmployeeTaskActions } from "@/components/digital-employees/digital-employee-task-actions";
import {
  buildDigitalEmployeeTaskViewHref,
  type DigitalEmployeeTaskFocusId,
  type DigitalEmployeeTaskAttentionKind,
  type DigitalEmployeeTaskQuickView,
  resolveDigitalEmployeeTaskFocusId,
  resolveDigitalEmployeeTaskAttentionKind,
  resolveDigitalEmployeeTaskQuickView,
} from "@/lib/digital-employees/task-views";
import { formatDigitalEmployeeExecutionSourceLabel } from "@/lib/digital-employees/display-labels";
import { findDigitalEmployeeToolDefinition } from "@/lib/digital-employees/tools/registry";

type DigitalEmployeeTaskListProps = {
  employeeId: string;
  initialAttentionKind?: DigitalEmployeeTaskAttentionKind;
  initialFocusedTaskId?: DigitalEmployeeTaskFocusId;
  initialQuickView?: DigitalEmployeeTaskQuickView;
  isAdmin: boolean;
  tasks: TaskListItem[];
};

type TaskListItem = {
  id: string;
  status: string;
  taskType: string;
  goal: string;
  scheduleType: string;
  scheduleConfig: Record<string, unknown> | null;
  targetAudience: string[];
  deliveryChannel: string;
  contentScope: string[];
  toolRequirements: string[];
  nextRunAt: Date | null;
  lastRunAt: Date | null;
  lastRunStatus: string | null;
  latestRunId?: string | null;
  latestRunSummary?: string | null;
  latestRunResultPayload?: Record<string, unknown> | null;
  latestRunError?: string | null;
  latestRunTriggerType?: string | null;
  createdAt: Date;
};

type TaskSummary = ReturnType<typeof summarizeDigitalEmployeeTasks>;

type TaskToolBadge = {
  label: string;
  tone: "neutral" | "warning";
};

function formatDigitalEmployeeTaskStatusLabel(
  status: Exclude<DigitalEmployeeTaskQuickView, "all" | "attention">
) {
  if (status === "active") return "进行中";
  if (status === "paused") return "已暂停";
  if (status === "blocked") return "已阻塞";
  return "已归档";
}

export function summarizeDigitalEmployeeTasks(tasks: TaskListItem[]) {
  const now = new Date();
  const upcomingRuns = tasks
    .map((task) => task.nextRunAt)
    .filter((value): value is Date => value instanceof Date && value.getTime() >= now.getTime())
    .sort((left, right) => left.getTime() - right.getTime());

  return {
    total: tasks.length,
    active: tasks.filter((task) => task.status === "active").length,
    attention: tasks.filter((task) => isAttentionDigitalEmployeeTask(task)).length,
    upcomingRunAt: upcomingRuns[0] ?? null,
  };
}

export function getDigitalEmployeeTaskSummaryCards(summary: TaskSummary) {
  return [
    {
      label: "总任务数",
      value: String(summary.total),
      quickView: "all" as const,
      secondary: null,
    },
    {
      label: formatDigitalEmployeeTaskStatusLabel("active"),
      value: String(summary.active),
      quickView: "active" as const,
      secondary: null,
    },
    {
      label: "需关注",
      value: String(summary.attention),
      quickView: "attention" as const,
      secondary: formatTaskRunTimestamp(summary.upcomingRunAt),
    },
  ];
}

export function getDigitalEmployeeTaskSummaryCardLabel(
  cardQuickView: DigitalEmployeeTaskQuickView,
  activeQuickView: DigitalEmployeeTaskQuickView,
  attentionKind: DigitalEmployeeTaskAttentionKind
) {
  if (cardQuickView !== activeQuickView) {
    return cardQuickView === "all"
      ? "总任务数"
      : cardQuickView === "active"
        ? formatDigitalEmployeeTaskStatusLabel("active")
        : "需关注";
  }

  if (cardQuickView === "attention") {
    return attentionKind === "blocked"
      ? `需关注 · ${formatDigitalEmployeeTaskStatusLabel("blocked")}`
      : attentionKind === "failed"
        ? "需关注 · 执行失败"
        : attentionKind === "overdue"
          ? "需关注 · 已逾期"
          : "需关注";
  }

  return cardQuickView === "active"
    ? formatDigitalEmployeeTaskStatusLabel("active")
    : "总任务数";
}

export function isAttentionDigitalEmployeeTask(
  task: TaskListItem,
  now = new Date()
) {
  return getDigitalEmployeeTaskAttentionKind(task, now) !== null;
}

export function getDigitalEmployeeTaskAttentionKind(
  task: TaskListItem,
  now = new Date()
): Exclude<DigitalEmployeeTaskAttentionKind, "all"> | null {
  if (task.status === "blocked") return "blocked";
  if (task.lastRunStatus === "failed") return "failed";
  if (task.nextRunAt && task.nextRunAt.getTime() < now.getTime()) return "overdue";
  return null;
}

export function getDigitalEmployeeTaskAttentionReason(
  task: TaskListItem,
  now = new Date()
) {
  const reasons: string[] = [];

  if (task.status === "blocked") {
    reasons.push("任务当前处于 blocked 状态");
  }

  if (task.lastRunStatus === "failed") {
    reasons.push(
      task.latestRunError
        ? `上次执行失败：${task.latestRunError}`
        : "上次执行失败"
    );
  }

  if (reasons.length > 0) {
    return `${reasons.join("，且")}。`;
  }

  if (task.nextRunAt && task.nextRunAt.getTime() < now.getTime()) {
    return "任务已超过预定执行时间，建议检查调度执行情况。";
  }

  return null;
}

export function filterDigitalEmployeeTasks(
  tasks: TaskListItem[],
  quickView: DigitalEmployeeTaskQuickView,
  now = new Date()
) {
  if (quickView === "all") return tasks;
  if (quickView === "attention") {
    return tasks.filter((task) => isAttentionDigitalEmployeeTask(task, now));
  }
  return tasks.filter((task) => task.status === quickView);
}

export function filterDigitalEmployeeTasksByAttentionKind(
  tasks: TaskListItem[],
  attentionKind: DigitalEmployeeTaskAttentionKind,
  now = new Date()
) {
  if (attentionKind === "all") return tasks;
  return tasks.filter(
    (task) => getDigitalEmployeeTaskAttentionKind(task, now) === attentionKind
  );
}

export function buildDigitalEmployeeTaskToolBadges(
  toolRequirements: string[]
): TaskToolBadge[] {
  return toolRequirements.map((toolKey) => {
    const definition = findDigitalEmployeeToolDefinition(toolKey);

    return {
      label: definition?.purpose ?? toolKey,
      tone: definition?.riskLevel === "high" ? "warning" : "neutral",
    };
  });
}

export function getDigitalEmployeeTaskCurrentViewLabel(
  quickView: DigitalEmployeeTaskQuickView,
  attentionKind: DigitalEmployeeTaskAttentionKind
) {
  if (quickView === "attention") {
    return attentionKind === "blocked"
      ? `需关注 · ${formatDigitalEmployeeTaskStatusLabel("blocked")}`
      : attentionKind === "failed"
        ? "需关注 · 执行失败"
        : attentionKind === "overdue"
          ? "需关注 · 已逾期"
          : "需关注";
  }

  return quickView === "all"
    ? "全部任务"
    : quickView === "active"
      ? formatDigitalEmployeeTaskStatusLabel("active")
      : quickView === "paused"
        ? formatDigitalEmployeeTaskStatusLabel("paused")
        : quickView === "blocked"
          ? formatDigitalEmployeeTaskStatusLabel("blocked")
          : formatDigitalEmployeeTaskStatusLabel("archived");
}

export function canResetDigitalEmployeeTaskFilters(
  quickView: DigitalEmployeeTaskQuickView,
  attentionKind: DigitalEmployeeTaskAttentionKind
) {
  return !(quickView === "all" && attentionKind === "all");
}

export function buildDigitalEmployeeTaskEmptyState(
  quickView: DigitalEmployeeTaskQuickView,
  attentionKind: DigitalEmployeeTaskAttentionKind
) {
  if (quickView === "attention") {
    if (attentionKind === "blocked") {
      return {
        title: `当前没有${formatDigitalEmployeeTaskStatusLabel("blocked")}任务`,
        description: "处于阻塞状态的长期任务，会集中显示在这里。",
      };
    }

    if (attentionKind === "failed") {
      return {
        title: "当前没有执行失败任务",
        description: "上次执行失败的长期任务，会集中显示在这里。",
      };
    }

    if (attentionKind === "overdue") {
      return {
        title: "当前没有已逾期任务",
        description: "已经超过预定执行时间的长期任务，会集中显示在这里。",
      };
    }

    return {
      title: "当前没有需关注任务",
      description: "已阻塞、执行失败或已逾期的长期任务，会集中显示在这里。",
    };
  }

  if (quickView === "active") {
    return {
      title: `当前没有${formatDigitalEmployeeTaskStatusLabel("active")}任务`,
      description: "当前处于进行中状态的长期任务，会集中显示在这里。",
    };
  }

  if (quickView === "paused") {
    return {
      title: `当前没有${formatDigitalEmployeeTaskStatusLabel("paused")}任务`,
      description: "当前处于暂停状态的长期任务，会集中显示在这里。",
    };
  }

  if (quickView === "blocked") {
    return {
      title: `当前没有${formatDigitalEmployeeTaskStatusLabel("blocked")}任务`,
      description: "当前处于阻塞状态的长期任务，会集中显示在这里。",
    };
  }

  if (quickView === "archived") {
    return {
      title: `当前没有${formatDigitalEmployeeTaskStatusLabel("archived")}任务`,
      description: "已归档的长期任务，会集中显示在这里。",
    };
  }

  return {
    title: "当前筛选条件下没有匹配的长期任务",
    description: "请调整筛选条件后再试。",
  };
}

export function getDigitalEmployeeTaskQuickViewOptions(
  tasks: TaskListItem[],
  now = new Date()
) {
  return [
    { value: "all", label: "全部任务", count: tasks.length },
    {
      value: "active",
      label: formatDigitalEmployeeTaskStatusLabel("active"),
      count: tasks.filter((task) => task.status === "active").length,
    },
    {
      value: "attention",
      label: "需关注",
      count: tasks.filter((task) => isAttentionDigitalEmployeeTask(task, now)).length,
    },
    {
      value: "paused",
      label: formatDigitalEmployeeTaskStatusLabel("paused"),
      count: tasks.filter((task) => task.status === "paused").length,
    },
    {
      value: "blocked",
      label: formatDigitalEmployeeTaskStatusLabel("blocked"),
      count: tasks.filter((task) => task.status === "blocked").length,
    },
    {
      value: "archived",
      label: formatDigitalEmployeeTaskStatusLabel("archived"),
      count: tasks.filter((task) => task.status === "archived").length,
    },
  ] as const;
}

export function getDigitalEmployeeTaskAttentionOptions(
  tasks: TaskListItem[],
  now = new Date()
) {
  return [
    {
      value: "all",
      label: "全部原因",
      count: tasks.filter((task) => isAttentionDigitalEmployeeTask(task, now)).length,
    },
    {
      value: "blocked",
      label: formatDigitalEmployeeTaskStatusLabel("blocked"),
      count: tasks.filter(
        (task) => getDigitalEmployeeTaskAttentionKind(task, now) === "blocked"
      ).length,
    },
    {
      value: "failed",
      label: "执行失败",
      count: tasks.filter(
        (task) => getDigitalEmployeeTaskAttentionKind(task, now) === "failed"
      ).length,
    },
    {
      value: "overdue",
      label: "已逾期",
      count: tasks.filter(
        (task) => getDigitalEmployeeTaskAttentionKind(task, now) === "overdue"
      ).length,
    },
  ] as const;
}

export function buildDigitalEmployeeTaskRunsHref(
  employeeId: string,
  taskId: string
) {
  return `/console/digital-employees/${employeeId}/runs?taskId=${taskId}`;
}

export function buildDigitalEmployeeTaskLatestRunHref(
  employeeId: string,
  taskId: string,
  runId?: string | null,
  lastRunStatus?: TaskListItem["lastRunStatus"]
) {
  if (!runId) {
    return null;
  }

  return lastRunStatus === "failed"
    ? `/console/digital-employees/${employeeId}/runs?view=attention&attentionKind=failed&taskId=${taskId}&focusRun=${runId}`
    : `/console/digital-employees/${employeeId}/runs?taskId=${taskId}&focusRun=${runId}`;
}

export function getDigitalEmployeeTaskLatestRunLinkLabel(task: Pick<
  TaskListItem,
  "lastRunStatus"
>) {
  return task.lastRunStatus === "failed" ? "查看失败运行" : "查看最近运行";
}

export function getDigitalEmployeeTaskLatestRunNote(task: Pick<
  TaskListItem,
  | "lastRunStatus"
  | "latestRunSummary"
  | "latestRunResultPayload"
  | "latestRunError"
  | "latestRunTriggerType"
>) {
  const sourceLabel = formatDigitalEmployeeExecutionSourceLabel(
    task.latestRunTriggerType
  );
  const sourcePrefix =
    sourceLabel === task.latestRunTriggerType || sourceLabel.length === 0
      ? ""
      : `${sourceLabel} · `;

  if (task.lastRunStatus === "failed" && task.latestRunError) {
    return `${sourcePrefix}${task.latestRunError}`;
  }

  if (
    task.latestRunResultPayload?.deliveryChannel === "email" &&
    typeof task.latestRunResultPayload.deliveredAt === "string"
  ) {
    const deliveredAt = new Date(task.latestRunResultPayload.deliveredAt);
    if (!Number.isNaN(deliveredAt.getTime())) {
      return `${sourcePrefix}邮件已发送于 ${format(deliveredAt, "yyyy-MM-dd HH:mm")}`;
    }
  }

  return task.latestRunSummary ? `${sourcePrefix}${task.latestRunSummary}` : null;
}

export function getFocusedDigitalEmployeeTaskNotice(
  focusedTaskId?: string | null,
  focusedTaskGoal?: string | null
) {
  return focusedTaskId
    ? `已聚焦来源任务 · ${focusedTaskGoal ?? focusedTaskId}`
    : null;
}

export function keepFocusedDigitalEmployeeTaskVisible(
  tasks: TaskListItem[],
  filteredTasks: TaskListItem[],
  focusedTaskId?: string | null
) {
  if (!focusedTaskId) {
    return filteredTasks;
  }

  const focusedTask = tasks.find((task) => task.id === focusedTaskId);
  if (!focusedTask) {
    return filteredTasks;
  }

  if (filteredTasks.some((task) => task.id === focusedTaskId)) {
    return filteredTasks;
  }

  return [focusedTask, ...filteredTasks];
}

export function buildDigitalEmployeeTaskClearFocusHref(
  pathname: string,
  searchParams: URLSearchParams,
  quickView: DigitalEmployeeTaskQuickView,
  attentionKind: DigitalEmployeeTaskAttentionKind
) {
  return buildDigitalEmployeeTaskViewHref(
    pathname,
    searchParams,
    quickView,
    attentionKind,
    null
  );
}

export function isFocusedDigitalEmployeeTaskOutsideView(
  visibleTasks: TaskListItem[],
  focusedTaskId?: string | null
) {
  if (!focusedTaskId) {
    return false;
  }

  return !visibleTasks.some((task) => task.id === focusedTaskId);
}

export function getMatchingFocusedDigitalEmployeeTaskViewLabel(
  task: TaskListItem,
  now = new Date()
) {
  const attentionKind = getDigitalEmployeeTaskAttentionKind(task, now);

  if (attentionKind === "blocked") {
    return `需关注 · ${formatDigitalEmployeeTaskStatusLabel("blocked")}`;
  }

  if (attentionKind === "failed") {
    return "需关注 · 执行失败";
  }

  if (attentionKind === "overdue") {
    return "需关注 · 已逾期";
  }

  return getDigitalEmployeeTaskCurrentViewLabel(
    task.status === "archived"
      ? "archived"
      : task.status === "paused"
        ? "paused"
        : task.status === "blocked"
          ? "blocked"
          : task.status === "active"
            ? "active"
            : "all",
    "all"
  );
}

export function buildMatchingFocusedDigitalEmployeeTaskViewHref(
  pathname: string,
  searchParams: URLSearchParams,
  task: TaskListItem,
  focusedTaskId: string,
  now = new Date()
) {
  const attentionKind = getDigitalEmployeeTaskAttentionKind(task, now);

  if (attentionKind) {
    return buildDigitalEmployeeTaskViewHref(
      pathname,
      searchParams,
      "attention",
      attentionKind,
      focusedTaskId
    );
  }

  const quickView =
    task.status === "archived"
      ? "archived"
      : task.status === "paused"
        ? "paused"
        : task.status === "blocked"
          ? "blocked"
          : task.status === "active"
            ? "active"
            : "all";

  return buildDigitalEmployeeTaskViewHref(
    pathname,
    searchParams,
    quickView,
    "all",
    focusedTaskId
  );
}

export function DigitalEmployeeTaskList({
  employeeId,
  initialAttentionKind = "all",
  initialFocusedTaskId = null,
  initialQuickView = "all",
  isAdmin,
  tasks,
}: DigitalEmployeeTaskListProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const quickView = resolveDigitalEmployeeTaskQuickView(
    searchParams.get("view") ?? initialQuickView
  );
  const attentionKind = resolveDigitalEmployeeTaskAttentionKind(
    searchParams.get("attentionKind") ?? initialAttentionKind
  );
  const focusedTaskId = resolveDigitalEmployeeTaskFocusId(
    searchParams.get("focusTask") ?? initialFocusedTaskId
  );
  const referenceNow = new Date();
  const summary = summarizeDigitalEmployeeTasks(tasks);
  const quickViewOptions = getDigitalEmployeeTaskQuickViewOptions(tasks, referenceNow);
  const attentionOptions = getDigitalEmployeeTaskAttentionOptions(tasks, referenceNow);
  const baseFilteredTasks = filterDigitalEmployeeTasks(tasks, quickView, referenceNow);
  const baseVisibleTasks =
    quickView === "attention"
      ? filterDigitalEmployeeTasksByAttentionKind(
          baseFilteredTasks,
          attentionKind,
          referenceNow
        )
      : baseFilteredTasks;
  const filteredTasks = keepFocusedDigitalEmployeeTaskVisible(
    tasks,
    baseVisibleTasks,
    focusedTaskId
  );
  const summaryCards = getDigitalEmployeeTaskSummaryCards(summary);
  const canResetFilters = canResetDigitalEmployeeTaskFilters(
    quickView,
    attentionKind
  );
  const emptyState = buildDigitalEmployeeTaskEmptyState(quickView, attentionKind);
  const focusedTaskRecord = focusedTaskId
    ? tasks.find((task) => task.id === focusedTaskId) ?? null
    : null;
  const focusedTaskNotice = getFocusedDigitalEmployeeTaskNotice(
    focusedTaskId,
    focusedTaskRecord?.goal
  );
  const focusedTaskOutsideView = isFocusedDigitalEmployeeTaskOutsideView(
    baseVisibleTasks,
    focusedTaskId
  );
  const missingFocusedTask = Boolean(focusedTaskId && !focusedTaskRecord);
  const clearFocusHref = buildDigitalEmployeeTaskClearFocusHref(
    pathname,
    new URLSearchParams(searchParams.toString()),
    quickView,
    attentionKind
  );
  const matchingFocusedTaskViewHref =
    focusedTaskRecord && focusedTaskOutsideView
      ? buildMatchingFocusedDigitalEmployeeTaskViewHref(
          pathname,
          new URLSearchParams(searchParams.toString()),
          focusedTaskRecord,
          focusedTaskId!
        )
      : null;

  function updateViewParams(
    nextQuickView: DigitalEmployeeTaskQuickView,
    nextAttentionKind: DigitalEmployeeTaskAttentionKind
  ) {
    const nextUrl = buildDigitalEmployeeTaskViewHref(
      pathname,
      new URLSearchParams(searchParams.toString()),
      nextQuickView,
      nextAttentionKind,
      focusedTaskId
    );
    router.replace(nextUrl, { scroll: false });
  }

  if (tasks.length === 0) {
    return (
      <div className="rounded-xl border bg-white p-6">
        <p className="text-sm text-muted-foreground">
          还没有长期任务，后续可通过管理员对话或 API 创建。
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border bg-white p-5">
        <div className="grid gap-3 md:grid-cols-3">
          {summaryCards.map((card) => {
            const selected = quickView === card.quickView;
            const cardLabel = getDigitalEmployeeTaskSummaryCardLabel(
              card.quickView,
              quickView,
              attentionKind
            );

            return (
              <button
                key={card.label}
                type="button"
                onClick={() => {
                  updateViewParams(
                    card.quickView,
                    card.quickView === "attention" ? attentionKind : "all"
                  );
                }}
                className={
                  selected
                    ? "rounded-lg border border-slate-900 bg-slate-900 p-4 text-left text-white"
                    : "rounded-lg border bg-slate-50 p-4 text-left"
                }
              >
                <p
                  className={
                    selected
                      ? "text-xs font-medium uppercase tracking-wide text-slate-200"
                      : "text-xs font-medium uppercase tracking-wide text-slate-500"
                  }
                >
                  {cardLabel}
                </p>
                <p
                  className={
                    selected
                      ? "mt-2 text-2xl font-semibold text-white"
                      : "mt-2 text-2xl font-semibold text-slate-900"
                  }
                >
                  {card.value}
                </p>
                {card.secondary ? (
                  <p
                    className={
                      selected
                        ? "mt-2 text-xs text-slate-200"
                        : "mt-2 text-xs text-slate-500"
                    }
                  >
                    最近下次执行：{card.secondary}
                  </p>
                ) : null}
              </button>
            );
          })}
        </div>
        <p className="mt-4 text-sm text-muted-foreground">
          当前视图：{getDigitalEmployeeTaskCurrentViewLabel(quickView, attentionKind)}
        </p>
        {focusedTaskNotice ? (
          <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-sky-700">
            <p>
              {missingFocusedTask
                ? `来源任务不存在或当前不可见 · ${focusedTaskId}`
                : focusedTaskNotice}
            </p>
            {focusedTaskRecord && focusedTaskOutsideView && matchingFocusedTaskViewHref ? (
              <Link
                href={matchingFocusedTaskViewHref}
                className="font-medium text-sky-700 underline underline-offset-2"
              >
                切换到
                {getMatchingFocusedDigitalEmployeeTaskViewLabel(focusedTaskRecord)}
                视图
              </Link>
            ) : null}
            <Link
              href={clearFocusHref}
              className="font-medium text-sky-700 underline underline-offset-2"
            >
              清除聚焦
            </Link>
          </div>
        ) : null}
      </div>

      <div className="rounded-xl border bg-white p-5">
        <div className="flex flex-wrap gap-2">
          {quickViewOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => {
                const nextQuickView = option.value as DigitalEmployeeTaskQuickView;
                updateViewParams(
                  nextQuickView,
                  nextQuickView === "attention" ? attentionKind : "all"
                );
              }}
              className={
                quickView === option.value
                  ? "h-9 rounded-full bg-slate-900 px-3 text-sm font-medium text-white"
                  : "h-9 rounded-full border bg-white px-3 text-sm text-slate-600"
              }
            >
              {option.label} {option.count}
            </button>
          ))}
        </div>
      </div>

      {quickView === "attention" ? (
        <div className="rounded-xl border bg-white p-5">
          <div className="flex flex-wrap gap-2">
            {attentionOptions.map((option) => (
              <button
              key={option.value}
              type="button"
              onClick={() =>
                updateViewParams(
                  "attention",
                  option.value as DigitalEmployeeTaskAttentionKind
                )
              }
              className={
                attentionKind === option.value
                    ? "h-9 rounded-full bg-amber-600 px-3 text-sm font-medium text-white"
                    : "h-9 rounded-full border bg-white px-3 text-sm text-slate-600"
                }
              >
                {option.label} {option.count}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {filteredTasks.length === 0 ? (
        <div className="rounded-xl border bg-white p-6">
          <p className="text-sm font-medium text-slate-900">{emptyState.title}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {emptyState.description}
          </p>
          {canResetFilters ? (
            <button
              type="button"
              onClick={() => {
                updateViewParams("all", "all");
              }}
              className="mt-4 h-9 rounded-full border bg-white px-3 text-sm text-slate-700 hover:bg-slate-50"
            >
              查看全部任务
            </button>
          ) : null}
        </div>
      ) : null}

      {filteredTasks.map((task) => (
        <div
          key={task.id}
          className={
            task.id === focusedTaskId
              ? "rounded-xl border-2 border-sky-500 bg-sky-50 p-5"
              : "rounded-xl border bg-white p-5"
          }
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold">{task.goal}</h2>
              {task.id === focusedTaskId ? (
                <p className="mt-2 text-xs font-medium uppercase tracking-wide text-sky-700">
                  来源运行关联任务
                </p>
              ) : null}
              <p className="mt-1 text-sm text-muted-foreground">
                {task.taskType} · {task.deliveryChannel}
              </p>
            </div>
            <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700">
              {task.status}
            </span>
          </div>
          {isAttentionDigitalEmployeeTask(task) ? (
            <div className="mt-3">
              <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800">
                需关注
              </span>
              {getDigitalEmployeeTaskAttentionReason(task) ? (
                <p className="mt-2 text-sm text-amber-800">
                  {getDigitalEmployeeTaskAttentionReason(task)}
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <div className="rounded-lg border bg-slate-50 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                调度
              </p>
              <p className="mt-2 text-sm text-slate-900">
                {formatTaskSchedule(task)}
              </p>
            </div>
            <div className="rounded-lg border bg-slate-50 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                发送对象
              </p>
              <p className="mt-2 text-sm text-slate-900">
                {formatTaskAudience(task.targetAudience)}
              </p>
            </div>
            <div className="rounded-lg border bg-slate-50 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                内容范围
              </p>
              <p className="mt-2 text-sm text-slate-900">
                {task.contentScope.join("、")}
              </p>
            </div>
            <div className="rounded-lg border bg-slate-50 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                工具要求
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {buildDigitalEmployeeTaskToolBadges(task.toolRequirements).map((badge) => (
                  <span
                    key={`${task.id}-${badge.label}`}
                    className={
                      badge.tone === "warning"
                        ? "rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800"
                        : "rounded-full bg-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700"
                    }
                  >
                    {badge.label}
                  </span>
                ))}
              </div>
            </div>
            <div className="rounded-lg border bg-slate-50 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                下次执行
              </p>
              <p className="mt-2 text-sm text-slate-900">
                {formatTaskRunTimestamp(task.nextRunAt)}
              </p>
            </div>
            <div className="rounded-lg border bg-slate-50 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                上次执行
              </p>
              <p className="mt-2 text-sm text-slate-900">
                {formatTaskRunTimestamp(task.lastRunAt)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {formatTaskLastRunStatus(task.lastRunStatus)}
              </p>
              {getDigitalEmployeeTaskLatestRunNote(task) ? (
                <p className="mt-1 text-xs text-slate-600">
                  {getDigitalEmployeeTaskLatestRunNote(task)}
                </p>
              ) : null}
            </div>
          </div>

          {isAdmin ? (
            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap gap-3">
                <Link
                  href={buildDigitalEmployeeTaskRunsHref(employeeId, task.id)}
                  className="inline-flex text-sm font-medium text-slate-700 hover:text-slate-900"
                >
                  查看相关运行
                </Link>
                {buildDigitalEmployeeTaskLatestRunHref(
                  employeeId,
                  task.id,
                  task.latestRunId,
                  task.lastRunStatus
                ) ? (
                  <Link
                    href={buildDigitalEmployeeTaskLatestRunHref(
                      employeeId,
                      task.id,
                      task.latestRunId,
                      task.lastRunStatus
                    )!}
                    className="inline-flex text-sm font-medium text-slate-700 hover:text-slate-900"
                  >
                    {getDigitalEmployeeTaskLatestRunLinkLabel(task)}
                  </Link>
                ) : null}
              </div>
              <DigitalEmployeeTaskActions
                employeeId={employeeId}
                taskId={task.id}
                status={task.status}
                schedule={formatTaskSchedule(task)}
              />
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}
