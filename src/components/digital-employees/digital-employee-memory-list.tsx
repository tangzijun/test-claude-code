"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { formatTaskRunTimestamp } from "@/components/digital-employees/list-formatters";
import {
  buildDigitalEmployeeMemoryBadges,
  buildDigitalEmployeeMemorySourceLink,
} from "@/lib/digital-employees/memory-display";
import {
  resolveDigitalEmployeeMemorySourceQuickView,
  resolveDigitalEmployeeMemoryQuickView,
  type DigitalEmployeeMemoryQuickView,
} from "@/lib/digital-employees/memory-views";

export {
  buildDigitalEmployeeMemoryBadges,
  buildDigitalEmployeeMemorySourceLink,
} from "@/lib/digital-employees/memory-display";

type DigitalEmployeeMemoryListProps = {
  employeeId: string;
  canManageMemories?: boolean;
  initialQuickView?: DigitalEmployeeMemoryQuickView;
  focusedMemoryId?: string | null;
  memories: Array<{
    id: string;
    runId: string | null;
    memoryType: string;
    summary: string;
    rationale: string | null;
    sourceType: string;
    status: string;
    invalidatedAt: Date | null;
    invalidatedBy: string | null;
    createdAt: Date;
  }>;
};
type MemorySummary = ReturnType<typeof summarizeDigitalEmployeeMemories>;
type MemorySummaryCard = {
  label: string;
  value: string;
  secondary: string | null;
  quickView: DigitalEmployeeMemoryQuickView;
};

type MemoryQuickViewOption = {
  value: DigitalEmployeeMemoryQuickView;
  label: string;
  count: number;
};

type MemorySummaryGridClass = "md:grid-cols-2 xl:grid-cols-4" | "md:grid-cols-3";
type MemorySourceGroup = {
  key: "runtime_recommendation" | "manual_governance" | "other";
  label: string;
  memories: DigitalEmployeeMemoryListProps["memories"];
};

type FocusedMemoryState =
  | {
      status: "none";
      memory: null;
      notice: null;
    }
  | {
      status: "found";
      memory: DigitalEmployeeMemoryListProps["memories"][number];
      notice: string;
    }
  | {
      status: "missing";
      memory: null;
    notice: string;
    };

type DigitalEmployeeMemoryActionFailureState = {
  message: string;
  failureRunHref: string | null;
};

export function summarizeDigitalEmployeeMemories(
  memories: DigitalEmployeeMemoryListProps["memories"]
) {
  const sorted = sortDigitalEmployeeMemories(memories);

  return {
    total: memories.length,
    observations: memories.filter((memory) => memory.memoryType === "observation")
      .length,
    runtimeRecommendations: memories.filter(
      (memory) => memory.sourceType === "runtime_recommendation"
    ).length,
    manualGovernance: memories.filter(
      (memory) => memory.sourceType === "manual_governance"
    ).length,
    invalidated: memories.filter((memory) => memory.status === "invalidated")
      .length,
    latestCreatedAt: sorted[0]?.createdAt ?? null,
  };
}

export function sortDigitalEmployeeMemories(
  memories: DigitalEmployeeMemoryListProps["memories"]
) {
  return [...memories].sort(
    (left, right) => right.createdAt.getTime() - left.createdAt.getTime()
  );
}

export function getDigitalEmployeeMemorySummaryCards(
  summary: MemorySummary
): MemorySummaryCard[] {
  return [
    {
      label: "总记忆数",
      value: String(summary.total),
      secondary: null,
      quickView: "all",
    },
    {
      label: "观察类",
      value: String(summary.observations),
      secondary: null,
      quickView: "observations",
    },
    {
      label: "运行时推荐",
      value: String(summary.runtimeRecommendations),
      secondary: null,
      quickView: "runtime_recommendation",
    },
    {
      label: "页面治理",
      value: String(summary.manualGovernance),
      secondary: null,
      quickView: "manual_governance",
    },
    {
      label: "已失效",
      value: String(summary.invalidated),
      secondary: "不再参与注入",
      quickView: "invalidated",
    },
    {
      label: "最近写入",
      value: formatTaskRunTimestamp(summary.latestCreatedAt),
      secondary: "最近一条记忆",
      quickView: "recent",
    },
  ];
}

export function filterDigitalEmployeeMemories(
  memories: DigitalEmployeeMemoryListProps["memories"],
  quickView: DigitalEmployeeMemoryQuickView,
  now = new Date()
) {
  if (quickView === "all") return memories;

  if (quickView === "observations") {
    return memories.filter((memory) => memory.memoryType === "observation");
  }

  if (quickView === "invalidated") {
    return memories.filter((memory) => memory.status === "invalidated");
  }

  if (quickView === "runtime_recommendation") {
    return memories.filter(
      (memory) => memory.sourceType === "runtime_recommendation"
    );
  }

  if (quickView === "manual_governance") {
    return memories.filter((memory) => memory.sourceType === "manual_governance");
  }

  return memories.filter(
    (memory) => memory.createdAt.getTime() >= now.getTime() - 24 * 60 * 60 * 1000
  );
}

export function getVisibleDigitalEmployeeMemories(
  memories: DigitalEmployeeMemoryListProps["memories"],
  quickView: DigitalEmployeeMemoryQuickView,
  focusedMemoryId?: string | null,
  now = new Date()
) {
  const filtered = filterDigitalEmployeeMemories(memories, quickView, now);

  if (!focusedMemoryId) {
    return sortDigitalEmployeeMemories(filtered);
  }

  const focusedMemory = memories.find((memory) => memory.id === focusedMemoryId);

  if (!focusedMemory) {
    return sortDigitalEmployeeMemories(filtered);
  }

  const withoutFocused = filtered.filter((memory) => memory.id !== focusedMemoryId);

  return [focusedMemory, ...sortDigitalEmployeeMemories(withoutFocused)];
}

export function isFocusedDigitalEmployeeMemoryOutsideQuickView(
  memories: DigitalEmployeeMemoryListProps["memories"],
  quickView: DigitalEmployeeMemoryQuickView,
  focusedMemoryId?: string | null,
  now = new Date()
) {
  if (!focusedMemoryId) {
    return false;
  }

  const filtered = filterDigitalEmployeeMemories(memories, quickView, now);

  return !filtered.some((memory) => memory.id === focusedMemoryId);
}

export function getDigitalEmployeeMemoryEmptyState(
  quickView: DigitalEmployeeMemoryQuickView
) {
  if (quickView === "observations") {
    return {
      title: "还没有观察类记忆",
      description: "当数字员工形成可复用的组织观察后，会在这里出现。",
      actionLabel: "查看全部记忆",
    };
  }

  if (quickView === "runtime_recommendation") {
    return {
      title: "还没有运行时推荐记忆",
      description: "当运行时建议沉淀成长期记忆后，会在这里出现。",
      actionLabel: "查看全部记忆",
    };
  }

  if (quickView === "invalidated") {
    return {
      title: "还没有失效记忆",
      description: "当管理员标记长期记忆失效后，会在这里集中查看。",
      actionLabel: "查看全部记忆",
    };
  }

  if (quickView === "manual_governance") {
    return {
      title: "还没有页面治理记忆",
      description: "当页面治理动作沉淀成长期记忆后，会在这里出现。",
      actionLabel: "查看全部记忆",
    };
  }

  if (quickView === "recent") {
    return {
      title: "最近 24 小时没有新记忆",
      description: "可以稍后再来看，或切回全部记忆查看历史沉淀。",
      actionLabel: "查看全部记忆",
    };
  }

  return {
    title: "还没有长期记忆",
    description: "后续对话、治理动作和调度执行会在这里沉淀。",
    actionLabel: null,
  };
}

export function buildDigitalEmployeeMemoryViewHref(
  pathname: string,
  quickView: DigitalEmployeeMemoryQuickView,
  focusedMemoryId?: string | null
) {
  const params = new URLSearchParams();

  if (quickView !== "all") {
    params.set("view", quickView);
  }

  if (focusedMemoryId) {
    params.set("focusMemory", focusedMemoryId);
  }

  const query = params.toString();

  if (!query) {
    return pathname;
  }

  return `${pathname}?${query}`;
}

export function buildDigitalEmployeeInvalidatedMemoryHref(
  pathname: string,
  memoryId: string
) {
  return buildDigitalEmployeeMemoryViewHref(pathname, "invalidated", memoryId);
}

export function buildDigitalEmployeeReactivatedMemoryHref(
  pathname: string,
  memory: DigitalEmployeeMemoryListProps["memories"][number]
) {
  return buildDigitalEmployeeMemoryViewHref(
    pathname,
    resolveDigitalEmployeeMemorySourceQuickView(memory.sourceType),
    memory.id
  );
}

export function buildDigitalEmployeeMemoryActionFailureState(input: {
  employeeId: string;
  memoryId: string;
  memoryView?: DigitalEmployeeMemoryQuickView | null;
  fallbackMessage: string;
  payload: { error?: string; runId?: string } | null;
}): DigitalEmployeeMemoryActionFailureState {
  const params = new URLSearchParams({
    view: "attention",
    attentionKind: "failed",
  });

  if (typeof input.payload?.runId === "string") {
    params.set("focusRun", input.payload.runId);
    params.set("focusMemory", input.memoryId);
    if (input.memoryView) {
      params.set("focusMemoryView", input.memoryView);
    }
  }

  return {
    message: input.payload?.error || input.fallbackMessage,
    failureRunHref:
      typeof input.payload?.runId === "string"
        ? `/console/digital-employees/${input.employeeId}/runs?${params.toString()}`
        : null,
  };
}

export function buildDigitalEmployeeInvalidatedMemoryNote(
  memory: DigitalEmployeeMemoryListProps["memories"][number]
) {
  if (memory.status !== "invalidated" || !memory.invalidatedAt) {
    return null;
  }

  return `失效时间：${formatTaskRunTimestamp(memory.invalidatedAt)}`;
}

export function buildClearFocusedDigitalEmployeeMemoryHref(
  pathname: string,
  quickView: DigitalEmployeeMemoryQuickView
) {
  return buildDigitalEmployeeMemoryViewHref(pathname, quickView, null);
}

export function buildFocusedDigitalEmployeeMemoryRecoveryHref(
  pathname: string
) {
  return buildDigitalEmployeeMemoryViewHref(pathname, "all", null);
}

export function buildMatchingFocusedDigitalEmployeeMemoryViewHref(
  pathname: string,
  memory: DigitalEmployeeMemoryListProps["memories"][number]
) {
  const nextQuickView =
    memory.status === "invalidated"
      ? "invalidated"
      : resolveDigitalEmployeeMemorySourceQuickView(memory.sourceType);

  return buildDigitalEmployeeMemoryViewHref(pathname, nextQuickView, memory.id);
}

export function getMatchingFocusedDigitalEmployeeMemoryViewLabel(
  memory: DigitalEmployeeMemoryListProps["memories"][number]
) {
  if (memory.status === "invalidated") {
    return "切换到已失效视图";
  }

  if (memory.sourceType === "manual_governance") {
    return "切换到页面治理视图";
  }

  if (memory.sourceType === "runtime_recommendation") {
    return "切换到运行时推荐视图";
  }

  return "切换到全部记忆";
}

export function isFocusedDigitalEmployeeMemory(
  memoryId: string,
  focusedMemoryId?: string | null
) {
  return Boolean(focusedMemoryId && memoryId === focusedMemoryId);
}

export function buildFocusedDigitalEmployeeMemoryNotice(
  memory?:
    | DigitalEmployeeMemoryListProps["memories"][number]
    | null
) {
  if (!memory) {
    return null;
  }

  const sourceLabel =
    memory.sourceType === "runtime_recommendation"
      ? "运行时推荐记忆"
      : memory.sourceType === "manual_governance"
        ? "页面治理记忆"
        : "来源记忆";

  return `已聚焦${sourceLabel} · ${memory.id}`;
}

export function buildFocusedDigitalEmployeeMemoryRunHref(
  employeeId: string,
  memory: DigitalEmployeeMemoryListProps["memories"][number] | null
) {
  if (!memory?.runId) {
    return null;
  }

  return buildDigitalEmployeeMemorySourceLink(
    memory,
    employeeId,
    memory.id,
    resolveDigitalEmployeeMemorySourceQuickView(memory.sourceType)
  )?.href ?? null;
}

export function getFocusedDigitalEmployeeMemoryState(
  memories: DigitalEmployeeMemoryListProps["memories"],
  focusedMemoryId?: string | null
): FocusedMemoryState {
  if (!focusedMemoryId) {
    return {
      status: "none",
      memory: null,
      notice: null,
    };
  }

  const focusedMemory =
    memories.find((memory) => memory.id === focusedMemoryId) ?? null;

  if (!focusedMemory) {
    return {
      status: "missing",
      memory: null,
      notice: `来源记忆不存在或当前不可见 · ${focusedMemoryId}`,
    };
  }

  return {
    status: "found",
    memory: focusedMemory,
    notice: buildFocusedDigitalEmployeeMemoryNotice(focusedMemory)!,
  };
}

export function getDigitalEmployeeMemoryQuickViewOptions(
  memories: DigitalEmployeeMemoryListProps["memories"],
  now = new Date()
): MemoryQuickViewOption[] {
  return [
    {
      value: "all",
      label: "全部记忆",
      count: memories.length,
    },
    {
      value: "observations",
      label: "观察类",
      count: memories.filter((memory) => memory.memoryType === "observation").length,
    },
    {
      value: "runtime_recommendation",
      label: "运行时推荐",
      count: memories.filter(
        (memory) => memory.sourceType === "runtime_recommendation"
      ).length,
    },
    {
      value: "manual_governance",
      label: "页面治理",
      count: memories.filter((memory) => memory.sourceType === "manual_governance")
        .length,
    },
    {
      value: "invalidated",
      label: "已失效",
      count: memories.filter((memory) => memory.status === "invalidated").length,
    },
    {
      value: "recent",
      label: "最近 24 小时",
      count: memories.filter(
        (memory) =>
          memory.createdAt.getTime() >= now.getTime() - 24 * 60 * 60 * 1000
      ).length,
    },
  ];
}

export function getDigitalEmployeeMemoryQuickViewContext(
  quickView: DigitalEmployeeMemoryQuickView
) {
  if (quickView === "observations") {
    return "正在查看观察类长期记忆。";
  }

  if (quickView === "runtime_recommendation") {
    return "正在查看由运行时推荐沉淀下来的长期记忆。";
  }

  if (quickView === "invalidated") {
    return "正在查看已被标记失效的长期记忆。";
  }

  if (quickView === "manual_governance") {
    return "正在查看由页面治理沉淀下来的长期记忆。";
  }

  if (quickView === "recent") {
    return "正在查看最近 24 小时内新增的长期记忆。";
  }

  return "正在查看全部长期记忆。";
}

export function getDigitalEmployeeMemoryCurrentViewLabel(
  quickView: DigitalEmployeeMemoryQuickView
) {
  if (quickView === "observations") {
    return "观察类";
  }

  if (quickView === "runtime_recommendation") {
    return "运行时推荐";
  }

  if (quickView === "invalidated") {
    return "已失效";
  }

  if (quickView === "manual_governance") {
    return "页面治理";
  }

  if (quickView === "recent") {
    return "最近 24 小时";
  }

  return "全部记忆";
}

export function getDigitalEmployeeMemorySummaryGridClass(
  summaryCards: MemorySummaryCard[]
): MemorySummaryGridClass {
  if (summaryCards.length >= 4) {
    return "md:grid-cols-2 xl:grid-cols-4";
  }

  return "md:grid-cols-3";
}

export function groupDigitalEmployeeMemoriesBySource(
  memories: DigitalEmployeeMemoryListProps["memories"]
): MemorySourceGroup[] {
  const runtimeRecommendationMemories = memories.filter(
    (memory) => memory.sourceType === "runtime_recommendation"
  );
  const manualGovernanceMemories = memories.filter(
    (memory) => memory.sourceType === "manual_governance"
  );
  const otherMemories = memories.filter(
    (memory) =>
      memory.sourceType !== "runtime_recommendation" &&
      memory.sourceType !== "manual_governance"
  );

  const groups: MemorySourceGroup[] = [
    {
      key: "runtime_recommendation",
      label: "运行时推荐",
      memories: runtimeRecommendationMemories,
    },
    {
      key: "manual_governance",
      label: "页面治理",
      memories: manualGovernanceMemories,
    },
    {
      key: "other",
      label: "其他来源",
      memories: otherMemories,
    },
  ];

  return groups.filter((group) => group.memories.length > 0);
}

export function formatDigitalEmployeeMemorySourceGroupLabel(
  label: string,
  count: number
) {
  return `${label} (${count})`;
}

export function getDigitalEmployeeMemorySourceGroupDescription(
  key: MemorySourceGroup["key"]
) {
  if (key === "runtime_recommendation") {
    return "由运行时推荐沉淀下来的长期记忆。";
  }

  if (key === "manual_governance") {
    return "由页面治理动作沉淀下来的长期记忆。";
  }

  return "来自其他来源的长期记忆。";
}

export function DigitalEmployeeMemoryList({
  employeeId,
  canManageMemories = false,
  memories,
  initialQuickView = "all",
  focusedMemoryId = null,
}: DigitalEmployeeMemoryListProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const quickView = resolveDigitalEmployeeMemoryQuickView(
    searchParams.get("view") ?? initialQuickView
  );
  const focusedMemoryState = getFocusedDigitalEmployeeMemoryState(
    memories,
    focusedMemoryId
  );
  const focusedMemoryRunHref =
    focusedMemoryState.status === "found"
      ? buildFocusedDigitalEmployeeMemoryRunHref(
          employeeId,
          focusedMemoryState.memory
        )
      : null;
  const summary = summarizeDigitalEmployeeMemories(memories);
  const summaryCards = getDigitalEmployeeMemorySummaryCards(summary);
  const summaryGridClass = getDigitalEmployeeMemorySummaryGridClass(summaryCards);
  const filteredMemories = getVisibleDigitalEmployeeMemories(
    memories,
    quickView,
    focusedMemoryId
  );
  const groupedMemories = groupDigitalEmployeeMemoriesBySource(filteredMemories);
  const focusedMemoryOutsideQuickView =
    isFocusedDigitalEmployeeMemoryOutsideQuickView(
      memories,
      quickView,
      focusedMemoryId
    );
  const focusedMemoryRecoveryHref =
    focusedMemoryState.status === "missing" || focusedMemoryOutsideQuickView
      ? buildFocusedDigitalEmployeeMemoryRecoveryHref(pathname)
      : null;
  const focusedMemoryRecord =
    focusedMemoryState.status === "found" ? focusedMemoryState.memory : null;
  const focusedMemoryMatchingViewHref =
    focusedMemoryRecord && focusedMemoryOutsideQuickView
      ? buildMatchingFocusedDigitalEmployeeMemoryViewHref(
          pathname,
          focusedMemoryRecord
        )
      : null;
  const quickViewOptions = getDigitalEmployeeMemoryQuickViewOptions(memories);
  const [pendingMemoryId, setPendingMemoryId] = useState<string | null>(null);
  const [actionError, setActionError] =
    useState<DigitalEmployeeMemoryActionFailureState | null>(null);

  function updateQuickView(nextQuickView: DigitalEmployeeMemoryQuickView) {
    router.replace(
      buildDigitalEmployeeMemoryViewHref(pathname, nextQuickView, focusedMemoryId),
      {
        scroll: false,
      }
    );
  }

  async function handleInvalidateMemory(
    memory: DigitalEmployeeMemoryListProps["memories"][number]
  ) {
    setPendingMemoryId(memory.id);
    setActionError(null);

    try {
      const res = await fetch(`/api/digital-employees/${employeeId}/memories`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          memoryId: memory.id,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw buildDigitalEmployeeMemoryActionFailureState({
          employeeId,
          memoryId: memory.id,
          memoryView: resolveDigitalEmployeeMemorySourceQuickView(memory.sourceType),
          fallbackMessage: "记忆失效操作失败",
          payload: data,
        });
      }

      toast.success("长期记忆已标记失效");
      router.replace(
        buildDigitalEmployeeInvalidatedMemoryHref(pathname, memory.id),
        {
          scroll: false,
        }
      );
      router.refresh();
    } catch (error) {
      const failureState =
        typeof error === "object" &&
        error !== null &&
        "message" in error
          ? (error as DigitalEmployeeMemoryActionFailureState)
          : {
              message: "记忆失效操作失败",
              failureRunHref: null,
            };
      setActionError(failureState);
      toast.error(failureState.message);
      router.refresh();
    } finally {
      setPendingMemoryId(null);
    }
  }

  async function handleReactivateMemory(
    memory: DigitalEmployeeMemoryListProps["memories"][number]
  ) {
    setPendingMemoryId(memory.id);
    setActionError(null);

    try {
      const res = await fetch(`/api/digital-employees/${employeeId}/memories`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "reactivate",
          memoryId: memory.id,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw buildDigitalEmployeeMemoryActionFailureState({
          employeeId,
          memoryId: memory.id,
          memoryView: resolveDigitalEmployeeMemorySourceQuickView(memory.sourceType),
          fallbackMessage: "记忆恢复操作失败",
          payload: data,
        });
      }

      toast.success("长期记忆已恢复有效");
      router.replace(buildDigitalEmployeeReactivatedMemoryHref(pathname, memory), {
        scroll: false,
      });
      router.refresh();
    } catch (error) {
      const failureState =
        typeof error === "object" &&
        error !== null &&
        "message" in error
          ? (error as DigitalEmployeeMemoryActionFailureState)
          : {
              message: "记忆恢复操作失败",
              failureRunHref: null,
            };
      setActionError(failureState);
      toast.error(failureState.message);
      router.refresh();
    } finally {
      setPendingMemoryId(null);
    }
  }

  if (memories.length === 0) {
    const emptyState = getDigitalEmployeeMemoryEmptyState("all");

    return (
      <div className="rounded-xl border bg-white p-6">
        <p className="text-sm font-medium text-slate-900">{emptyState.title}</p>
        <p className="mt-2 text-sm text-muted-foreground">
          {emptyState.description}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {focusedMemoryState.notice ? (
        <div
          className={
            focusedMemoryState.status === "missing"
              ? "rounded-xl border border-amber-200 bg-amber-50 p-4"
              : "rounded-xl border border-sky-200 bg-sky-50 p-4"
          }
        >
          <p className="text-sm font-medium text-sky-800">
            {focusedMemoryState.notice}
          </p>
          <p className="mt-1 text-sm text-sky-700">
            {focusedMemoryState.status === "missing"
              ? "这条记忆可能已被清理、过期，或当前筛选范围内无法查看。"
              : "这条记忆来自运行页的来源链接，下面已为你高亮对应记忆。"}
          </p>
          {focusedMemoryState.status === "found" && focusedMemoryOutsideQuickView ? (
            <p className="mt-1 text-sm text-sky-700">
              这条记忆不属于当前筛选视图，已临时保留在列表顶部。
            </p>
          ) : null}
          <div className="mt-3 flex flex-wrap gap-3">
            {focusedMemoryRecoveryHref ? (
              <Link
                href={focusedMemoryRecoveryHref}
                className="inline-flex text-sm font-medium text-sky-700 hover:text-sky-800"
              >
                {focusedMemoryState.status === "missing"
                  ? "查看全部记忆"
                  : "回到全部记忆"}
              </Link>
            ) : null}
            {focusedMemoryMatchingViewHref ? (
              <Link
                href={focusedMemoryMatchingViewHref}
                className="inline-flex text-sm font-medium text-sky-700 hover:text-sky-800"
              >
                {getMatchingFocusedDigitalEmployeeMemoryViewLabel(
                  focusedMemoryRecord!
                )}
              </Link>
            ) : null}
            {focusedMemoryRunHref ? (
              <Link
                href={focusedMemoryRunHref}
                className="inline-flex text-sm font-medium text-sky-700 hover:text-sky-800"
              >
                查看来源运行
              </Link>
            ) : null}
            <Link
              href={buildClearFocusedDigitalEmployeeMemoryHref(pathname, quickView)}
              className="inline-flex text-sm font-medium text-sky-700 hover:text-sky-800"
            >
              清除聚焦
            </Link>
          </div>
        </div>
      ) : null}

      <div className="rounded-xl border bg-white p-5">
        <div className={`grid gap-3 ${summaryGridClass}`}>
          {summaryCards.map((card) => (
            <button
              key={card.label}
              type="button"
              onClick={() => updateQuickView(card.quickView)}
              className={
                quickView === card.quickView
                  ? "rounded-lg border border-slate-900 bg-slate-900 p-4 text-left text-white"
                  : "rounded-lg border bg-slate-50 p-4 text-left"
              }
            >
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                {card.label}
              </p>
              <p
                className={
                  quickView === card.quickView
                    ? "mt-2 text-2xl font-semibold text-white"
                    : "mt-2 text-2xl font-semibold text-slate-900"
                }
              >
                {card.value}
              </p>
              {card.secondary ? (
                <p
                  className={
                    quickView === card.quickView
                      ? "mt-1 text-xs text-slate-200"
                      : "mt-1 text-xs text-slate-500"
                  }
                >
                  {card.secondary}
                </p>
              ) : null}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl border bg-white p-5">
        <div className="flex flex-wrap gap-2">
          {quickViewOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => updateQuickView(option.value)}
              className={
                quickView === option.value
                  ? "h-9 rounded-full bg-slate-900 px-3 text-sm font-medium text-white"
                  : "h-9 rounded-full border bg-white px-3 text-sm text-slate-600"
              }
            >
              {option.label} ({option.count})
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          当前视图：{getDigitalEmployeeMemoryCurrentViewLabel(quickView)}
        </p>
        <p className="mt-3 text-sm text-muted-foreground">
          {getDigitalEmployeeMemoryQuickViewContext(quickView)}
        </p>
        {actionError ? (
          <div className="mt-3 space-y-1 text-sm text-red-600">
            <p>{actionError.message}</p>
            {actionError.failureRunHref ? (
              <a href={actionError.failureRunHref} className="underline underline-offset-2">
                查看失败运行
              </a>
            ) : null}
          </div>
        ) : null}
      </div>

      {groupedMemories.map((group) => (
        <section key={group.key} className="space-y-3">
          {groupedMemories.length > 1 ? (
            <div className="px-1">
              <h2 className="text-sm font-semibold text-slate-900">
                {formatDigitalEmployeeMemorySourceGroupLabel(
                  group.label,
                  group.memories.length
                )}
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {getDigitalEmployeeMemorySourceGroupDescription(group.key)}
              </p>
            </div>
          ) : null}

          {group.memories.map((memory) => {
            const focused = isFocusedDigitalEmployeeMemory(
              memory.id,
              focusedMemoryId
            );
            const sourceLink = buildDigitalEmployeeMemorySourceLink(
              memory,
              employeeId,
              focused ? memory.id : focusedMemoryId,
              focused ? quickView : null
            );

            return (
              <div
                key={memory.id}
                className={
                  focused
                    ? "rounded-xl border-2 border-sky-500 bg-sky-50 p-5"
                    : "rounded-xl border bg-white p-5"
                }
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold">{memory.summary}</h2>
                    {focused ? (
                      <p className="mt-2 text-xs font-medium uppercase tracking-wide text-sky-700">
                        来源运行写入
                      </p>
                    ) : null}
                    {memory.status === "invalidated" ? (
                      <p className="mt-2 text-xs text-amber-700">
                        这条长期记忆已被管理员标记失效，不再参与后续记忆注入。
                      </p>
                    ) : null}
                    {buildDigitalEmployeeInvalidatedMemoryNote(memory) ? (
                      <p className="mt-1 text-xs text-amber-700">
                        {buildDigitalEmployeeInvalidatedMemoryNote(memory)}
                      </p>
                    ) : null}
                    <div className="mt-2 flex flex-wrap gap-2">
                      {buildDigitalEmployeeMemoryBadges(memory).map((badge) => (
                        <span
                          key={`${memory.id}-${badge.label}`}
                          className={
                            badge.tone === "info"
                              ? "rounded-full bg-sky-100 px-2.5 py-1 text-xs font-medium text-sky-700"
                              : "rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
                          }
                        >
                          {badge.label}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                      {formatTaskRunTimestamp(memory.createdAt)}
                    </span>
                    {canManageMemories ? (
                      memory.status === "invalidated" ? (
                        <button
                          type="button"
                          onClick={() => handleReactivateMemory(memory)}
                          disabled={pendingMemoryId !== null}
                          className="rounded-lg border px-2.5 py-1 text-xs font-medium text-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {pendingMemoryId === memory.id ? "恢复中..." : "恢复有效"}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleInvalidateMemory(memory)}
                          disabled={pendingMemoryId !== null}
                          className="rounded-lg border px-2.5 py-1 text-xs font-medium text-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {pendingMemoryId === memory.id ? "标记中..." : "标记失效"}
                        </button>
                      )
                    ) : null}
                  </div>
                </div>

                {memory.rationale ? (
                  <p className="mt-3 text-sm text-slate-600">
                    {memory.rationale}
                  </p>
                ) : null}

                {sourceLink ? (
                  <Link
                    href={sourceLink.href}
                    className="mt-3 inline-flex text-sm font-medium text-sky-700 hover:text-sky-800"
                  >
                    {sourceLink.label}
                  </Link>
                ) : null}
              </div>
            );
          })}
        </section>
      ))}

      {filteredMemories.length === 0 ? (
        <div className="rounded-xl border border-dashed bg-slate-50 p-5">
          <p className="text-sm font-medium text-slate-900">
            {getDigitalEmployeeMemoryEmptyState(quickView).title}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            {getDigitalEmployeeMemoryEmptyState(quickView).description}
          </p>
          {getDigitalEmployeeMemoryEmptyState(quickView).actionLabel ? (
            <button
              type="button"
              onClick={() => updateQuickView("all")}
              className="mt-3 inline-flex text-sm font-medium text-sky-700 hover:text-sky-800"
            >
              {getDigitalEmployeeMemoryEmptyState(quickView).actionLabel}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
