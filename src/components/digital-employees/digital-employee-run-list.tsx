"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";
import {
  buildRunAuditEventLink,
  buildRunAuditEventBadges,
  buildRunDetailSections,
  formatRunAuditEventLabel,
  formatRunAuditEventSummary,
} from "@/components/digital-employees/list-formatters";
import { resolveDigitalEmployeeMemoryQuickView } from "@/lib/digital-employees/memory-views";
import {
  type DigitalEmployeeRunAttentionKind,
  type DigitalEmployeeRunDraftType,
  type DigitalEmployeeRunGovernanceKind,
  type DigitalEmployeeRunQuickView,
  type DigitalEmployeeRunTaskFilter,
  type DigitalEmployeeRunTriggerType,
  type DigitalEmployeeRunTruthState,
  resolveDigitalEmployeeRunAttentionKind,
  resolveDigitalEmployeeRunDraftType,
  resolveDigitalEmployeeRunGovernanceKind,
  resolveDigitalEmployeeRunQuickView,
  resolveDigitalEmployeeRunTaskId,
  resolveDigitalEmployeeRunTriggerType,
  resolveDigitalEmployeeRunTruthState,
} from "@/lib/digital-employees/run-views";

type DigitalEmployeeRunListProps = {
  employeeId?: string;
  referenceNowIso?: string;
  focusedRunId?: string | null;
  focusedMemoryId?: string | null;
  focusedMemoryView?: string | null;
  initialDraftType?: DigitalEmployeeRunDraftType;
  initialQuickView?: DigitalEmployeeRunQuickView;
  initialAttentionKind?: DigitalEmployeeRunAttentionKind;
  initialGovernanceKind?: DigitalEmployeeRunGovernanceKind;
  initialTriggerType?: DigitalEmployeeRunTriggerType;
  initialTruthState?: DigitalEmployeeRunTruthState;
  initialTaskId?: DigitalEmployeeRunTaskFilter;
  runs: Array<{
    id: string;
    taskId?: string | null;
    taskGoal?: string | null;
    triggerType: string;
    status: string;
    truthState: string;
    intentType: string;
    draftType: string | null;
    resultSummary: string | null;
    resultPayload: Record<string, unknown> | null;
    createdAt: Date;
    audits: Array<{
      id: string;
      eventType: string;
      payload: Record<string, unknown> | null;
      createdAt: Date;
    }>;
  }>;
};

type RunFilterState = {
  truthState: DigitalEmployeeRunTruthState;
  draftType: DigitalEmployeeRunDraftType;
  triggerType: DigitalEmployeeRunTriggerType;
  taskId: DigitalEmployeeRunTaskFilter;
};

type RunViewFilterState = RunFilterState & {
  quickView: DigitalEmployeeRunQuickView;
};

type RunResetState = RunViewFilterState & {
  attentionKind: DigitalEmployeeRunAttentionKind;
  governanceKind: DigitalEmployeeRunGovernanceKind;
};

type RunGroup = {
  key: "task" | "persona" | "memory" | "system";
  label: string;
  runs: DigitalEmployeeRunListProps["runs"];
};

type RunAudit = DigitalEmployeeRunListProps["runs"][number]["audits"][number];

export function getDigitalEmployeeRunGroupLinkTarget(
  groupKey: RunGroup["key"]
): {
  quickView: "governance";
  governanceKind: Exclude<DigitalEmployeeRunGovernanceKind, "all">;
} {
  return {
    quickView: "governance" as const,
    governanceKind:
      groupKey === "task"
        ? "task"
        : groupKey === "persona"
          ? "persona"
          : groupKey === "memory"
            ? "memory"
            : "system",
  };
}

export function getDigitalEmployeeRunGroupLinkLabel(groupKey: RunGroup["key"]) {
  return groupKey === "task"
    ? "查看任务治理分组"
    : groupKey === "persona"
      ? "查看 Persona 治理分组"
      : groupKey === "memory"
        ? "查看记忆治理分组"
        : "查看系统运行分组";
}

export function isDigitalEmployeeRunGroupActive(
  quickView: DigitalEmployeeRunQuickView,
  governanceKind: DigitalEmployeeRunGovernanceKind,
  groupKey: RunGroup["key"]
) {
  if (quickView !== "governance") {
    return false;
  }

  if (governanceKind === "all") {
    return false;
  }

  return getDigitalEmployeeRunGroupLinkTarget(groupKey).governanceKind === governanceKind;
}

export function getDigitalEmployeeRunAttentionKind(
  run: DigitalEmployeeRunListProps["runs"][number],
  now = new Date()
): Exclude<DigitalEmployeeRunAttentionKind, "all"> | null {
  if (run.status === "failed") return "failed";

  if (
    run.status === "executing" &&
    run.createdAt.getTime() < now.getTime() - 60 * 60 * 1000
  ) {
    return "stalled";
  }

  return null;
}

export function isAttentionDigitalEmployeeRun(
  run: DigitalEmployeeRunListProps["runs"][number],
  now = new Date()
) {
  return getDigitalEmployeeRunAttentionKind(run, now) !== null;
}

export function isFocusedDigitalEmployeeRun(
  runId: string,
  focusedRunId?: string | null
) {
  return Boolean(focusedRunId && runId === focusedRunId);
}

export function getFocusedDigitalEmployeeRunNotice(
  focusedRunId?: string | null,
  focusedMemoryId?: string | null
) {
  if (!focusedRunId) {
    if (!focusedMemoryId) {
      return null;
    }

    return `已聚焦来源记忆 · ${focusedMemoryId}`;
  }

  return focusedMemoryId
    ? `已聚焦来源运行 · ${focusedRunId}（来自记忆 ${focusedMemoryId}）`
    : `已聚焦来源运行 · ${focusedRunId}`;
}

export function buildFocusedDigitalEmployeeRunOutsideViewNotice(
  quickView: DigitalEmployeeRunQuickView,
  governanceKind: DigitalEmployeeRunGovernanceKind = "all"
) {
  if (quickView === "governance") {
    if (governanceKind === "task") {
      return "这条运行不属于当前任务治理视图，已临时保留在列表顶部。";
    }

    if (governanceKind === "persona") {
      return "这条运行不属于当前 Persona 治理视图，已临时保留在列表顶部。";
    }

    if (governanceKind === "memory") {
      return "这条运行不属于当前记忆治理视图，已临时保留在列表顶部。";
    }

    if (governanceKind === "system") {
      return "这条运行不属于当前系统运行视图，已临时保留在列表顶部。";
    }
  }

  if (quickView === "attention") {
    return "这条运行不属于当前需关注视图，已临时保留在列表顶部。";
  }

  return "这条运行不属于当前筛选视图，已临时保留在列表顶部。";
}

export function getFocusedDigitalEmployeeRunState(
  runs: DigitalEmployeeRunListProps["runs"],
  focusedRunId?: string | null,
  focusedMemoryId?: string | null
) {
  if (!focusedRunId) {
    return {
      status: focusedMemoryId ? "memory_only" : "none",
      notice: getFocusedDigitalEmployeeRunNotice(null, focusedMemoryId),
    } as const;
  }

  if (!runs.some((run) => run.id === focusedRunId)) {
    return {
      status: "missing",
      notice: `来源运行不存在或当前不可见 · ${focusedRunId}`,
    } as const;
  }

  return {
    status: "found",
    notice: getFocusedDigitalEmployeeRunNotice(focusedRunId, focusedMemoryId),
  } as const;
}

export function getVisibleDigitalEmployeeRuns(
  filteredRuns: DigitalEmployeeRunListProps["runs"],
  allRuns: DigitalEmployeeRunListProps["runs"],
  attentionKind: DigitalEmployeeRunAttentionKind,
  focusedRunId?: string | null,
  now = new Date()
) {
  const visibleRuns = filterDigitalEmployeeRunsByAttentionKind(
    filteredRuns,
    attentionKind,
    now
  );

  if (!focusedRunId) {
    return visibleRuns;
  }

  const focusedRun = allRuns.find((run) => run.id === focusedRunId);
  if (!focusedRun) {
    return visibleRuns;
  }

  if (visibleRuns.some((run) => run.id === focusedRunId)) {
    return visibleRuns;
  }

  return [focusedRun, ...visibleRuns];
}

export function isFocusedDigitalEmployeeRunOutsideQuickView(
  filteredRuns: DigitalEmployeeRunListProps["runs"],
  quickView: DigitalEmployeeRunQuickView,
  attentionKind: DigitalEmployeeRunAttentionKind,
  governanceKind: DigitalEmployeeRunGovernanceKind,
  focusedRunId?: string | null,
  now = new Date()
) {
  if (!focusedRunId) {
    return false;
  }

  const scopedRuns =
    quickView === "governance"
      ? filterDigitalEmployeeRunsByGovernanceKind(filteredRuns, governanceKind)
      : quickView === "attention"
        ? filterDigitalEmployeeRunsByAttentionKind(
            filteredRuns,
            attentionKind,
            now
          )
        : filteredRuns;

  return !scopedRuns.some((run) => run.id === focusedRunId);
}

export function buildFocusedDigitalEmployeeRunMemoryLink(
  employeeId: string,
  focusedMemoryId?: string | null,
  focusedMemoryView?: string | null
) {
  if (!employeeId || !focusedMemoryId) {
    return null;
  }

  const quickView = resolveDigitalEmployeeMemoryQuickView(focusedMemoryView);

  return `/console/digital-employees/${employeeId}/memories?view=${quickView}&focusMemory=${focusedMemoryId}`;
}

export function buildClearFocusedDigitalEmployeeRunHref(
  pathname: string,
  searchParams: URLSearchParams
) {
  const params = new URLSearchParams(searchParams.toString());
  params.delete("focusRun");
  params.delete("focusMemory");
  params.delete("focusMemoryView");

  return params.toString() ? `${pathname}?${params.toString()}` : pathname;
}

export function buildDigitalEmployeeRunViewHref(
  pathname: string,
  searchParams: URLSearchParams,
  quickView: DigitalEmployeeRunQuickView,
  attentionKind: DigitalEmployeeRunAttentionKind = "all",
  governanceKind: DigitalEmployeeRunGovernanceKind = "all",
  truthState: DigitalEmployeeRunTruthState = "all",
  draftType: DigitalEmployeeRunDraftType = "all",
  triggerType: DigitalEmployeeRunTriggerType = "all",
  taskId: DigitalEmployeeRunTaskFilter = "all"
) {
  const params = new URLSearchParams(searchParams.toString());

  if (quickView === "all") {
    params.delete("view");
  } else {
    params.set("view", quickView);
  }

  if (quickView !== "attention" || attentionKind === "all") {
    params.delete("attentionKind");
  } else {
    params.set("attentionKind", attentionKind);
  }

  if (quickView !== "governance" || governanceKind === "all") {
    params.delete("governanceKind");
  } else {
    params.set("governanceKind", governanceKind);
  }

  if (truthState === "all") {
    params.delete("truthState");
  } else {
    params.set("truthState", truthState);
  }

  if (draftType === "all") {
    params.delete("draftType");
  } else {
    params.set("draftType", draftType);
  }

  if (triggerType === "all") {
    params.delete("triggerType");
  } else {
    params.set("triggerType", triggerType);
  }

  if (taskId === "all") {
    params.delete("taskId");
  } else {
    params.set("taskId", taskId);
  }

  return params.toString() ? `${pathname}?${params.toString()}` : pathname;
}

export function buildFocusedDigitalEmployeeRunMatchingViewLink(
  pathname: string,
  searchParams: URLSearchParams,
  run: DigitalEmployeeRunListProps["runs"][number],
  now = new Date()
) {
  const governanceKind = getDigitalEmployeeRunGovernanceKind(run);
  const attentionKind = getDigitalEmployeeRunAttentionKind(run, now);

  if (governanceKind === "task") {
    return {
      href: buildDigitalEmployeeRunViewHref(
        pathname,
        searchParams,
        "governance",
        "all",
        "task"
      ),
      label: "切换到任务治理视图",
    };
  }

  if (governanceKind === "persona") {
    return {
      href: buildDigitalEmployeeRunViewHref(
        pathname,
        searchParams,
        "governance",
        "all",
        "persona"
      ),
      label: "切换到 Persona 治理视图",
    };
  }

  if (governanceKind === "memory") {
    return {
      href: buildDigitalEmployeeRunViewHref(
        pathname,
        searchParams,
        "governance",
        "all",
        "memory"
      ),
      label: "切换到记忆治理视图",
    };
  }

  if (attentionKind) {
    return {
      href: buildDigitalEmployeeRunViewHref(
        pathname,
        searchParams,
        "attention",
        attentionKind,
        "all"
      ),
      label: `切换到${attentionKind === "failed" ? "执行失败" : "执行停滞"}视图`,
    };
  }

  return null;
}

export function getFocusedDigitalEmployeeRunMemoryLinkLabel(
  focusedMemoryId?: string | null,
  focusedMemoryView?: string | null
) {
  if (!focusedMemoryId) {
    return "返回记忆";
  }

  const quickView = resolveDigitalEmployeeMemoryQuickView(focusedMemoryView);

  if (quickView === "runtime_recommendation") {
    return `返回运行时推荐记忆 ${focusedMemoryId}`;
  }

  if (quickView === "recent") {
    return `返回最近记忆 ${focusedMemoryId}`;
  }

  if (quickView === "observations") {
    return `返回观察类记忆 ${focusedMemoryId}`;
  }

  if (quickView === "manual_governance") {
    return `返回页面治理记忆 ${focusedMemoryId}`;
  }

  return `返回记忆 ${focusedMemoryId}`;
}

export function getDigitalEmployeeRunAttentionReason(
  run: DigitalEmployeeRunListProps["runs"][number],
  now = new Date()
) {
  if (run.status === "failed") {
    return "运行执行失败，建议检查本次执行链路。";
  }

  if (
    run.status === "executing" &&
    run.createdAt.getTime() < now.getTime() - 60 * 60 * 1000
  ) {
    return "运行长时间停留在执行中，建议检查调度或外部依赖。";
  }

  return null;
}

export function isGovernanceDigitalEmployeeRun(
  run: DigitalEmployeeRunListProps["runs"][number]
) {
  return (
    Boolean(run.draftType) ||
    run.triggerType === "task_run" ||
    run.intentType === "employee_update" ||
    run.intentType === "memory_update" ||
    run.audits.some(
      (audit) =>
        audit.eventType.startsWith("memory_") || audit.eventType === "employee_renamed"
    )
  );
}

export function getDigitalEmployeeRunGovernanceKind(
  run: DigitalEmployeeRunListProps["runs"][number]
): Exclude<DigitalEmployeeRunGovernanceKind, "all"> {
  if (run.draftType === "task_delegation" || run.triggerType === "task_run") {
    return "task";
  }

  if (run.draftType === "identity_update") {
    return "persona";
  }

  if (
    run.intentType === "memory_update" ||
    run.audits.some((audit) => audit.eventType.startsWith("memory_"))
  ) {
    return "memory";
  }

  return "system";
}

export function filterDigitalEmployeeRuns(
  runs: DigitalEmployeeRunListProps["runs"],
  filters: RunViewFilterState,
  now = new Date()
) {
  return runs.filter((run) => {
    if (filters.quickView === "governance" && !isGovernanceDigitalEmployeeRun(run)) {
      return false;
    }

    if (
      filters.quickView === "recent" &&
      run.createdAt.getTime() < now.getTime() - 24 * 60 * 60 * 1000
    ) {
      return false;
    }

    if (
      filters.quickView === "attention" &&
      !isAttentionDigitalEmployeeRun(run, now)
    ) {
      return false;
    }

    if (filters.truthState !== "all" && run.truthState !== filters.truthState) {
      return false;
    }

    if (filters.draftType !== "all" && (run.draftType ?? "none") !== filters.draftType) {
      return false;
    }

    if (filters.triggerType !== "all" && run.triggerType !== filters.triggerType) {
      return false;
    }

    if (filters.taskId !== "all" && run.taskId !== filters.taskId) {
      return false;
    }

    return true;
  });
}

export function filterDigitalEmployeeRunsByAttentionKind(
  runs: DigitalEmployeeRunListProps["runs"],
  attentionKind: DigitalEmployeeRunAttentionKind,
  now = new Date()
) {
  if (attentionKind === "all") return runs;
  return runs.filter(
    (run) => getDigitalEmployeeRunAttentionKind(run, now) === attentionKind
  );
}

export function getDigitalEmployeeRunAttentionOptions(
  runs: DigitalEmployeeRunListProps["runs"],
  now = new Date()
) {
  const attentionRuns = runs.filter((run) => isAttentionDigitalEmployeeRun(run, now));

  return [
    { value: "all", label: "全部原因", count: attentionRuns.length },
    {
      value: "failed",
      label: "执行失败",
      count: filterDigitalEmployeeRunsByAttentionKind(
        attentionRuns,
        "failed",
        now
      ).length,
    },
    {
      value: "stalled",
      label: "执行停滞",
      count: filterDigitalEmployeeRunsByAttentionKind(
        attentionRuns,
        "stalled",
        now
      ).length,
    },
  ] as const;
}

export function filterDigitalEmployeeRunsByGovernanceKind(
  runs: DigitalEmployeeRunListProps["runs"],
  governanceKind: DigitalEmployeeRunGovernanceKind
) {
  if (governanceKind === "all") return runs;
  return runs.filter(
    (run) => getDigitalEmployeeRunGovernanceKind(run) === governanceKind
  );
}

export function getDigitalEmployeeRunGovernanceOptions(
  runs: DigitalEmployeeRunListProps["runs"]
) {
  const governanceRuns = runs.filter((run) => isGovernanceDigitalEmployeeRun(run));

  return [
    { value: "all", label: "全部治理", count: governanceRuns.length },
    {
      value: "task",
      label: "任务治理",
      count: filterDigitalEmployeeRunsByGovernanceKind(governanceRuns, "task").length,
    },
    {
      value: "persona",
      label: "Persona 治理",
      count: filterDigitalEmployeeRunsByGovernanceKind(governanceRuns, "persona").length,
    },
    {
      value: "memory",
      label: "记忆治理",
      count: filterDigitalEmployeeRunsByGovernanceKind(governanceRuns, "memory").length,
    },
    {
      value: "system",
      label: "系统运行",
      count: filterDigitalEmployeeRunsByGovernanceKind(governanceRuns, "system").length,
    },
  ] as const;
}

export function summarizeDigitalEmployeeRuns(
  runs: DigitalEmployeeRunListProps["runs"],
  now = new Date()
) {
  return {
    total: runs.length,
    governance: runs.filter((run) => isGovernanceDigitalEmployeeRun(run)).length,
    completed: runs.filter((run) => run.truthState === "已创建" || run.truthState === "已执行")
      .length,
    incomplete: runs.filter((run) => run.truthState === "未完成").length,
    attention: runs.filter((run) => isAttentionDigitalEmployeeRun(run, now)).length,
  };
}

export function getDigitalEmployeeRunSummaryCards(
  summary: ReturnType<typeof summarizeDigitalEmployeeRuns>
) {
  return [
    {
      label: "总运行数",
      value: String(summary.total),
      quickView: "all" as const,
    },
    {
      label: "治理动作",
      value: String(summary.governance),
      quickView: "governance" as const,
    },
    {
      label: "需关注",
      value: String(summary.attention),
      quickView: "attention" as const,
    },
  ];
}

export function getDigitalEmployeeRunQuickViewOptions(
  runs: DigitalEmployeeRunListProps["runs"],
  now = new Date()
) {
  return [
    { value: "all", label: "全部运行", count: runs.length },
    {
      value: "governance",
      label: "只看治理动作",
      count: runs.filter((run) => isGovernanceDigitalEmployeeRun(run)).length,
    },
    {
      value: "recent",
      label: "最近 24 小时",
      count: runs.filter(
        (run) => run.createdAt.getTime() >= now.getTime() - 24 * 60 * 60 * 1000
      ).length,
    },
    {
      value: "attention",
      label: "需关注",
      count: runs.filter((run) => isAttentionDigitalEmployeeRun(run, now)).length,
    },
  ] as const;
}

export function isDigitalEmployeeRunSummaryCardActive(
  cardQuickView: DigitalEmployeeRunQuickView,
  activeQuickView: DigitalEmployeeRunQuickView
) {
  return cardQuickView === activeQuickView;
}

export function getDigitalEmployeeRunSummaryCardLabel(
  cardQuickView: DigitalEmployeeRunQuickView,
  activeQuickView: DigitalEmployeeRunQuickView,
  attentionKind: DigitalEmployeeRunAttentionKind,
  governanceKind: DigitalEmployeeRunGovernanceKind
) {
  if (cardQuickView !== activeQuickView) {
    return cardQuickView === "all"
      ? "总运行数"
      : cardQuickView === "governance"
        ? "治理动作"
        : cardQuickView === "attention"
          ? "需关注"
          : "总运行数";
  }

  if (cardQuickView === "governance") {
    return governanceKind === "task"
      ? "治理动作 · 任务治理"
      : governanceKind === "persona"
        ? "治理动作 · Persona 治理"
        : governanceKind === "memory"
          ? "治理动作 · 记忆治理"
          : governanceKind === "system"
            ? "治理动作 · 系统运行"
            : "治理动作";
  }

  if (cardQuickView === "attention") {
    return attentionKind === "failed"
      ? "需关注 · 执行失败"
      : attentionKind === "stalled"
        ? "需关注 · 执行停滞"
        : "需关注";
  }

  return "总运行数";
}

export function getDigitalEmployeeRunCurrentViewLabel(
  quickView: DigitalEmployeeRunQuickView,
  attentionKind: DigitalEmployeeRunAttentionKind,
  governanceKind: DigitalEmployeeRunGovernanceKind
) {
  if (quickView === "governance") {
    return getDigitalEmployeeRunSummaryCardLabel(
      "governance",
      "governance",
      attentionKind,
      governanceKind
    );
  }

  if (quickView === "attention") {
    return getDigitalEmployeeRunSummaryCardLabel(
      "attention",
      "attention",
      attentionKind,
      governanceKind
    );
  }

  return quickView === "recent" ? "最近 24 小时" : "全部运行";
}

export function getDigitalEmployeeRunFilterSummaryLabel(
  filters: RunFilterState,
  taskGoal?: string | null
) {
  const parts: string[] = [];

  if (filters.truthState !== "all") {
    parts.push(`truth state=${filters.truthState}`);
  }

  if (filters.draftType !== "all") {
    parts.push(
      filters.draftType === "none"
        ? "draft=无 draft"
        : `draft=${filters.draftType}`
    );
  }

  if (filters.triggerType !== "all") {
    parts.push(`trigger=${filters.triggerType}`);
  }

  if (filters.taskId !== "all") {
    parts.push(`task=${taskGoal ?? filters.taskId}`);
  }

  return parts.length > 0 ? `附加筛选：${parts.join(" · ")}` : null;
}

export function getDigitalEmployeeRunTaskFilterNotice(
  taskId: DigitalEmployeeRunTaskFilter,
  taskGoal?: string | null
) {
  return taskId === "all" ? null : `正在查看任务相关运行 · ${taskGoal ?? taskId}`;
}

export function buildDigitalEmployeeRunTaskFilterBackHref(
  employeeId: string,
  taskId: DigitalEmployeeRunTaskFilter,
  focusedRun?: Pick<
    DigitalEmployeeRunListProps["runs"][number],
    "status"
  > | null
) {
  if (!employeeId || taskId === "all") {
    return null;
  }

  if (focusedRun?.status === "failed") {
    return `/console/digital-employees/${employeeId}/tasks?view=attention&attentionKind=failed&focusTask=${taskId}`;
  }

  return `/console/digital-employees/${employeeId}/tasks?focusTask=${taskId}`;
}

export function buildDigitalEmployeeRunEmptyState(
  quickView: DigitalEmployeeRunQuickView,
  governanceKind: DigitalEmployeeRunGovernanceKind = "all"
) {
  if (quickView === "attention") {
    return {
      title: "当前没有需关注运行",
      description: "执行失败或长时间停滞的运行，会集中显示在这里。",
    };
  }

  if (quickView === "governance") {
    if (governanceKind === "task") {
      return {
        title: "当前没有任务治理运行",
        description: "长期任务的创建、更新和执行，会集中显示在这里。",
      };
    }

    if (governanceKind === "persona") {
      return {
        title: "当前没有 Persona 治理运行",
        description: "数字员工身份、职责和表达风格的治理，会集中显示在这里。",
      };
    }

    if (governanceKind === "memory") {
      return {
        title: "当前没有记忆治理运行",
        description: "长期记忆的写入、失效和恢复，会集中显示在这里。",
      };
    }

    if (governanceKind === "system") {
      return {
        title: "当前没有系统运行",
        description: "不属于任务、Persona 或记忆治理的系统运行，会集中显示在这里。",
      };
    }

    return {
      title: "当前没有治理动作",
      description: "Persona、任务和记忆治理相关的运行，会集中显示在这里。",
    };
  }

  if (quickView === "recent") {
    return {
      title: "最近 24 小时没有运行",
      description: "最近一天内的新运行，会集中显示在这里。",
    };
  }

  return {
    title: "当前筛选条件下没有匹配的运行记录",
    description: "请调整筛选条件后再试。",
  };
}

export function canResetDigitalEmployeeRunFilters(state: RunResetState) {
  return !(
    state.truthState === "all" &&
    state.draftType === "all" &&
    state.triggerType === "all" &&
    state.taskId === "all" &&
    state.quickView === "all" &&
    state.attentionKind === "all" &&
    state.governanceKind === "all"
  );
}

export function groupDigitalEmployeeRuns(
  runs: DigitalEmployeeRunListProps["runs"]
): RunGroup[] {
  const taskRuns: DigitalEmployeeRunListProps["runs"] = [];
  const personaRuns: DigitalEmployeeRunListProps["runs"] = [];
  const memoryRuns: DigitalEmployeeRunListProps["runs"] = [];
  const systemRuns: DigitalEmployeeRunListProps["runs"] = [];

  for (const run of runs) {
    if (run.draftType === "task_delegation" || run.triggerType === "task_run") {
      taskRuns.push(run);
      continue;
    }

    if (run.draftType === "identity_update") {
      personaRuns.push(run);
      continue;
    }

    if (
      run.intentType === "memory_update" ||
      run.audits.some((audit) => audit.eventType.startsWith("memory_"))
    ) {
      memoryRuns.push(run);
      continue;
    }

    systemRuns.push(run);
  }

  const groups: RunGroup[] = [
    { key: "task", label: "任务治理", runs: taskRuns },
    { key: "persona", label: "Persona 治理", runs: personaRuns },
    { key: "memory", label: "记忆治理", runs: memoryRuns },
    { key: "system", label: "系统运行", runs: systemRuns },
  ];

  return groups.filter((group) => group.runs.length > 0);
}

export function dedupeDigitalEmployeeRunAudits(audits: RunAudit[]) {
  return audits.filter((audit, index) => {
    if (index === 0) {
      return true;
    }

    const previous = audits[index - 1];
    if (!previous) {
      return true;
    }

    return !(
      previous.eventType === audit.eventType &&
      JSON.stringify(previous.payload ?? null) ===
        JSON.stringify(audit.payload ?? null)
    );
  });
}

export function DigitalEmployeeRunList({
  employeeId = "",
  referenceNowIso,
  runs,
  focusedRunId = null,
  focusedMemoryId = null,
  focusedMemoryView = null,
  initialDraftType = "all",
  initialQuickView = "all",
  initialAttentionKind = "all",
  initialGovernanceKind = "all",
  initialTriggerType = "all",
  initialTruthState = "all",
  initialTaskId = "all",
}: DigitalEmployeeRunListProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const quickView = resolveDigitalEmployeeRunQuickView(
    searchParams.get("view") ?? initialQuickView
  );
  const attentionKind = resolveDigitalEmployeeRunAttentionKind(
    searchParams.get("attentionKind") ?? initialAttentionKind
  );
  const governanceKind = resolveDigitalEmployeeRunGovernanceKind(
    searchParams.get("governanceKind") ?? initialGovernanceKind
  );
  const filters: RunFilterState = useMemo(
    () => ({
      truthState: resolveDigitalEmployeeRunTruthState(
        searchParams.get("truthState") ?? initialTruthState
      ),
      draftType: resolveDigitalEmployeeRunDraftType(
        searchParams.get("draftType") ?? initialDraftType
      ),
      triggerType: resolveDigitalEmployeeRunTriggerType(
        searchParams.get("triggerType") ?? initialTriggerType
      ),
      taskId: resolveDigitalEmployeeRunTaskId(
        searchParams.get("taskId") ?? initialTaskId
      ),
    }),
    [
      initialDraftType,
      initialTaskId,
      initialTriggerType,
      initialTruthState,
      searchParams,
    ]
  );
  const referenceNow = useMemo(
    () => (referenceNowIso ? new Date(referenceNowIso) : new Date()),
    [referenceNowIso]
  );

  function updateViewParams(
    quickView: DigitalEmployeeRunQuickView,
    nextAttentionKind: DigitalEmployeeRunAttentionKind,
    nextGovernanceKind: DigitalEmployeeRunGovernanceKind,
    nextFilters: RunFilterState = filters
  ) {
    const nextUrl = buildDigitalEmployeeRunViewHref(
      pathname,
      new URLSearchParams(searchParams.toString()),
      quickView,
      nextAttentionKind,
      nextGovernanceKind,
      nextFilters.truthState,
      nextFilters.draftType,
      nextFilters.triggerType,
      nextFilters.taskId
    );
    router.replace(nextUrl, { scroll: false });
  }

  const baseFilteredRuns = useMemo(
    () => filterDigitalEmployeeRuns(runs, { ...filters, quickView }, referenceNow),
    [filters, quickView, referenceNow, runs]
  );
  const filteredRuns = useMemo(
    () => {
      const scopedRuns =
        quickView === "governance"
          ? filterDigitalEmployeeRunsByGovernanceKind(
              baseFilteredRuns,
              governanceKind
            )
          : baseFilteredRuns;

      return quickView === "attention"
        ? getVisibleDigitalEmployeeRuns(
            scopedRuns,
            runs,
            attentionKind,
            focusedRunId,
            referenceNow
          )
        : getVisibleDigitalEmployeeRuns(
            scopedRuns,
            runs,
            "all",
            focusedRunId,
            referenceNow
          );
    },
    [
      attentionKind,
      baseFilteredRuns,
      focusedRunId,
      governanceKind,
      quickView,
      referenceNow,
      runs,
    ]
  );
  const focusedRunOutsideQuickView = useMemo(
    () =>
      isFocusedDigitalEmployeeRunOutsideQuickView(
        baseFilteredRuns,
        quickView,
        quickView === "attention" ? attentionKind : "all",
        quickView === "governance" ? governanceKind : "all",
        focusedRunId,
        referenceNow
      ),
    [
      attentionKind,
      baseFilteredRuns,
      focusedRunId,
      governanceKind,
      quickView,
      referenceNow,
    ]
  );
  const groupedRuns = useMemo(
    () => groupDigitalEmployeeRuns(filteredRuns),
    [filteredRuns]
  );
  const governanceOptions = useMemo(
    () => getDigitalEmployeeRunGovernanceOptions(baseFilteredRuns),
    [baseFilteredRuns]
  );
  const attentionOptions = useMemo(
    () => getDigitalEmployeeRunAttentionOptions(baseFilteredRuns, referenceNow),
    [baseFilteredRuns, referenceNow]
  );
  const summary = useMemo(
    () => summarizeDigitalEmployeeRuns(runs, referenceNow),
    [referenceNow, runs]
  );
  const summaryCards = useMemo(
    () => getDigitalEmployeeRunSummaryCards(summary),
    [summary]
  );
  const quickViewOptions = useMemo(
    () => getDigitalEmployeeRunQuickViewOptions(runs, referenceNow),
    [referenceNow, runs]
  );
  const focusedMemoryLink = buildFocusedDigitalEmployeeRunMemoryLink(
    employeeId,
    focusedMemoryId,
    focusedMemoryView
  );
  const clearFocusedRunHref = buildClearFocusedDigitalEmployeeRunHref(
    pathname,
    new URLSearchParams(searchParams.toString())
  );
  const focusedMemoryLinkLabel = getFocusedDigitalEmployeeRunMemoryLinkLabel(
    focusedMemoryId,
    focusedMemoryView
  );
  const focusedRunState = getFocusedDigitalEmployeeRunState(
    runs,
    focusedRunId,
    focusedMemoryId
  );
  const activeTaskGoal =
    filters.taskId !== "all"
      ? runs.find((run) => run.taskId === filters.taskId)?.taskGoal ?? null
      : null;
  const focusedRunRecord = focusedRunId
    ? runs.find((run) => run.id === focusedRunId) ?? null
    : null;
  const focusedRunNotice = focusedRunState.notice;
  const emptyState = buildDigitalEmployeeRunEmptyState(
    quickView,
    governanceKind
  );
  const canResetFilters = canResetDigitalEmployeeRunFilters({
    truthState: filters.truthState,
    draftType: filters.draftType,
    triggerType: filters.triggerType,
    taskId: filters.taskId,
    quickView,
    attentionKind,
    governanceKind,
  });
  const focusedRunOutsideViewNotice = buildFocusedDigitalEmployeeRunOutsideViewNotice(
    quickView,
    governanceKind
  );
  const focusedRunMatchingViewLink = focusedRunRecord
    ? buildFocusedDigitalEmployeeRunMatchingViewLink(
        pathname,
        new URLSearchParams(searchParams.toString()),
        focusedRunRecord,
        referenceNow
      )
    : null;

  if (runs.length === 0) {
    return (
      <div className="rounded-xl border bg-white p-6">
        <p className="text-sm text-muted-foreground">
          还没有运行记录，后续对话和任务执行会在这里沉淀。
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {focusedRunNotice ? (
        <div className="rounded-xl border border-sky-200 bg-sky-50 p-4">
          <p className="text-sm font-medium text-sky-800">
            {focusedRunNotice}
          </p>
          <p className="mt-1 text-sm text-sky-700">
            {focusedRunState.status === "missing"
              ? "这条来源运行可能已被清理，或当前筛选范围内不可见。"
              : "这条运行来自长期记忆来源链接，下面已为你高亮对应 run。"}
          </p>
          {focusedRunOutsideQuickView && focusedRunState.status === "found" ? (
            <div className="mt-2 space-y-2">
              <p className="text-sm text-sky-700">{focusedRunOutsideViewNotice}</p>
              {focusedRunMatchingViewLink ? (
                <Link
                  href={focusedRunMatchingViewLink.href}
                  className="inline-flex text-sm font-medium text-sky-700 hover:text-sky-800"
                >
                  {focusedRunMatchingViewLink.label}
                </Link>
              ) : null}
            </div>
          ) : null}
          {focusedMemoryLink ? (
            <div className="mt-3 flex flex-wrap gap-4">
              <Link
                href={focusedMemoryLink}
                className="inline-flex text-sm font-medium text-sky-700 hover:text-sky-800"
              >
                {focusedMemoryLinkLabel}
              </Link>
              <Link
                href={clearFocusedRunHref}
                className="inline-flex text-sm font-medium text-sky-700 hover:text-sky-800"
              >
                清除聚焦
              </Link>
            </div>
          ) : focusedRunState.status !== "none" ? (
            <div className="mt-3 flex flex-wrap gap-4">
              <Link
                href={clearFocusedRunHref}
                className="inline-flex text-sm font-medium text-sky-700 hover:text-sky-800"
              >
                清除聚焦
              </Link>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="rounded-xl border bg-white p-5">
        <div className="space-y-4">
          <div className="grid gap-3 md:grid-cols-3">
            {summaryCards.map((card) => {
              const selected = isDigitalEmployeeRunSummaryCardActive(
                card.quickView,
                quickView
              );
              const cardLabel = getDigitalEmployeeRunSummaryCardLabel(
                card.quickView,
                quickView,
                attentionKind,
                governanceKind
              );

              return (
                <button
                  key={card.label}
                  type="button"
                  onClick={() => {
                    const nextQuickView = card.quickView;
                    updateViewParams(
                      nextQuickView,
                      nextQuickView === "attention" ? attentionKind : "all",
                      nextQuickView === "governance" ? governanceKind : "all"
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
                </button>
              );
            })}
          </div>

          <p className="text-sm text-muted-foreground">
            当前视图：{getDigitalEmployeeRunCurrentViewLabel(
              quickView,
              attentionKind,
              governanceKind
            )}
          </p>
          {getDigitalEmployeeRunTaskFilterNotice(filters.taskId, activeTaskGoal) ? (
            <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
              <p>
                {getDigitalEmployeeRunTaskFilterNotice(
                  filters.taskId,
                  activeTaskGoal
                )}
              </p>
              {buildDigitalEmployeeRunTaskFilterBackHref(
                employeeId,
                filters.taskId,
                focusedRunRecord
              ) ? (
                <Link
                  href={buildDigitalEmployeeRunTaskFilterBackHref(
                    employeeId,
                    filters.taskId,
                    focusedRunRecord
                  )!}
                  className="inline-flex font-medium text-slate-700 hover:text-slate-900"
                >
                  返回任务列表
                </Link>
              ) : null}
            </div>
          ) : null}
          {getDigitalEmployeeRunFilterSummaryLabel(filters, activeTaskGoal) ? (
            <p className="mt-1 text-sm text-muted-foreground">
              {getDigitalEmployeeRunFilterSummaryLabel(filters, activeTaskGoal)}
            </p>
          ) : null}

          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-wrap gap-2">
              {quickViewOptions.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => {
                    const nextQuickView =
                      option.value as DigitalEmployeeRunQuickView;
                    updateViewParams(
                      nextQuickView,
                      nextQuickView === "attention" ? attentionKind : "all",
                      nextQuickView === "governance" ? governanceKind : "all"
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
            <div className="flex flex-wrap gap-2">
              <select
                value={filters.truthState}
                onChange={(event) =>
                  updateViewParams(quickView, attentionKind, governanceKind, {
                    ...filters,
                    truthState: resolveDigitalEmployeeRunTruthState(
                      event.target.value
                    ),
                  })
                }
                className="h-9 rounded-lg border px-3 text-sm"
              >
                <option value="all">全部 truth state</option>
                <option value="已创建">已创建</option>
                <option value="已执行">已执行</option>
                <option value="已理解">已理解</option>
                <option value="未完成">未完成</option>
              </select>
              <select
                value={filters.draftType}
                onChange={(event) =>
                  updateViewParams(quickView, attentionKind, governanceKind, {
                    ...filters,
                    draftType: resolveDigitalEmployeeRunDraftType(
                      event.target.value
                    ),
                  })
                }
                className="h-9 rounded-lg border px-3 text-sm"
              >
                <option value="all">全部 draft</option>
                <option value="task_delegation">task_delegation</option>
                <option value="identity_update">identity_update</option>
                <option value="none">无 draft</option>
              </select>
              <select
                value={filters.triggerType}
                onChange={(event) =>
                  updateViewParams(quickView, attentionKind, governanceKind, {
                    ...filters,
                    triggerType: resolveDigitalEmployeeRunTriggerType(
                      event.target.value
                    ),
                  })
                }
                className="h-9 rounded-lg border px-3 text-sm"
              >
                <option value="all">全部触发类型</option>
                <option value="conversation_run">conversation_run</option>
                <option value="task_run">task_run</option>
                <option value="event_run">event_run</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {quickView === "attention" ? (
        <div className="rounded-xl border bg-white p-5">
          <div className="flex flex-wrap gap-2">
            {attentionOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  const nextKind =
                    option.value as DigitalEmployeeRunAttentionKind;
                  updateViewParams("attention", nextKind, "all");
                }}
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

      {quickView === "governance" ? (
        <div className="rounded-xl border bg-white p-5">
          <div className="flex flex-wrap gap-2">
            {governanceOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  const nextKind =
                    option.value as DigitalEmployeeRunGovernanceKind;
                  updateViewParams("governance", "all", nextKind);
                }}
                className={
                  governanceKind === option.value
                    ? "h-9 rounded-full bg-indigo-600 px-3 text-sm font-medium text-white"
                    : "h-9 rounded-full border bg-white px-3 text-sm text-slate-600"
                }
              >
                {option.label} {option.count}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {filteredRuns.length === 0 ? (
        <div className="rounded-xl border bg-white p-6">
          <p className="text-sm font-medium text-slate-900">{emptyState.title}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {emptyState.description}
          </p>
          {canResetFilters ? (
            <button
              type="button"
              onClick={() =>
                updateViewParams("all", "all", "all", {
                  truthState: "all",
                  draftType: "all",
                  triggerType: "all",
                  taskId: "all",
                })
              }
              className="mt-4 h-9 rounded-full border bg-white px-3 text-sm text-slate-700 hover:bg-slate-50"
            >
              查看全部运行
            </button>
          ) : null}
        </div>
      ) : null}

      {groupedRuns.map((group) => (
        <section key={group.key} className="space-y-3">
          <div className="flex items-center justify-between">
            {(() => {
              const activeGroup = isDigitalEmployeeRunGroupActive(
                quickView,
                governanceKind,
                group.key
              );

              return (
            <button
              type="button"
              aria-label={getDigitalEmployeeRunGroupLinkLabel(group.key)}
              onClick={() => {
                const target = getDigitalEmployeeRunGroupLinkTarget(group.key);
                updateViewParams(
                  target.quickView,
                  "all",
                  target.governanceKind
                );
              }}
              className={
                activeGroup
                  ? "rounded-full bg-indigo-50 px-3 py-1 text-left text-base font-semibold text-indigo-700 ring-1 ring-indigo-200"
                  : "text-left text-base font-semibold text-slate-900 hover:text-slate-700"
              }
            >
              {group.label}
            </button>
              );
            })()}
            <span className="text-sm text-muted-foreground">{group.runs.length} 条</span>
          </div>

          {group.runs.map((run) => {
            const focused = isFocusedDigitalEmployeeRun(run.id, focusedRunId);

            return (
            <div
              key={run.id}
              className={
                focused
                  ? "rounded-xl border-2 border-sky-500 bg-sky-50 p-5"
                  : "rounded-xl border bg-white p-5"
              }
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold">{run.intentType}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {run.triggerType} · {run.truthState}
                  </p>
                  {focused ? (
                    <p className="mt-2 text-xs font-medium uppercase tracking-wide text-sky-700">
                      来源记忆
                    </p>
                  ) : null}
                </div>
                <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700">
                  {run.status}
                </span>
              </div>

              {isAttentionDigitalEmployeeRun(run) ? (
                <div className="mt-3">
                  <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800">
                    需关注
                  </span>
                  {getDigitalEmployeeRunAttentionReason(run) ? (
                    <p className="mt-2 text-sm text-amber-800">
                      {getDigitalEmployeeRunAttentionReason(run)}
                    </p>
                  ) : null}
                </div>
              ) : null}

              {run.draftType ? (
                <p className="mt-3 text-xs font-medium uppercase tracking-wide text-slate-500">
                  draft: {run.draftType}
                </p>
              ) : null}

              {run.resultSummary ? (
                <p className="mt-4 text-sm text-muted-foreground">{run.resultSummary}</p>
              ) : null}

              {buildRunDetailSections(run).length > 0 ? (
                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  {buildRunDetailSections(run).map((section) => (
                    <div
                      key={section.label}
                      className="rounded-lg border bg-slate-50 p-4"
                    >
                      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                        {section.label}
                      </p>
                      <p className="mt-2 text-sm text-slate-900">{section.value}</p>
                    </div>
                  ))}
                </div>
              ) : null}

              {run.audits.length > 0 ? (
                <div className="mt-5 rounded-lg border bg-slate-50 p-4">
                  <h4 className="text-sm font-semibold text-slate-900">审计事件</h4>
                  <div className="mt-3 space-y-3">
                    {dedupeDigitalEmployeeRunAudits(run.audits).map((audit) => {
                      const auditLink = employeeId
                        ? buildRunAuditEventLink(audit, employeeId)
                        : null;

                      return (
                        <div key={audit.id} className="border-l-2 border-slate-200 pl-3">
                          <p className="text-sm font-medium text-slate-900">
                            {formatRunAuditEventLabel(audit.eventType, {
                              runStatus: run.status,
                            })}
                          </p>
                          {buildRunAuditEventBadges(audit).length > 0 ? (
                            <div className="mt-2 flex flex-wrap gap-2">
                              {buildRunAuditEventBadges(audit).map((badge) => (
                                <span
                                  key={`${audit.id}-${badge.label}`}
                                  className={
                                    badge.tone === "warning"
                                      ? "rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800"
                                      : "rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
                                  }
                                >
                                  {badge.label}
                                </span>
                              ))}
                            </div>
                          ) : null}
                          {formatRunAuditEventSummary(audit) ? (
                            <p className="mt-1 text-sm text-muted-foreground">
                              {formatRunAuditEventSummary(audit)}
                            </p>
                          ) : null}
                          {auditLink ? (
                            <Link
                              href={auditLink.href}
                              className="mt-2 inline-flex text-sm font-medium text-sky-700 hover:text-sky-800"
                            >
                              {auditLink.label}
                            </Link>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>
          );
          })}
        </section>
      ))}
    </div>
  );
}
