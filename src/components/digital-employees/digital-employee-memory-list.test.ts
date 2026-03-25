import { describe, expect, it } from "bun:test";
import { resolveDigitalEmployeeMemoryQuickView } from "@/lib/digital-employees/memory-views";
import {
  buildDigitalEmployeeMemoryActionFailureState,
  buildDigitalEmployeeMemoryBadges,
  buildDigitalEmployeeInvalidatedMemoryHref,
  buildDigitalEmployeeInvalidatedMemoryNote,
  buildDigitalEmployeeReactivatedMemoryHref,
  buildClearFocusedDigitalEmployeeMemoryHref,
  buildFocusedDigitalEmployeeMemoryNotice,
  buildFocusedDigitalEmployeeMemoryRunHref,
  buildFocusedDigitalEmployeeMemoryRecoveryHref,
  buildMatchingFocusedDigitalEmployeeMemoryViewHref,
  getFocusedDigitalEmployeeMemoryState,
  buildDigitalEmployeeMemorySourceLink,
  buildDigitalEmployeeMemoryViewHref,
  filterDigitalEmployeeMemories,
  getVisibleDigitalEmployeeMemories,
  isFocusedDigitalEmployeeMemoryOutsideQuickView,
  getDigitalEmployeeMemoryEmptyState,
  getDigitalEmployeeMemoryCurrentViewLabel,
  getDigitalEmployeeMemoryQuickViewOptions,
  getDigitalEmployeeMemoryQuickViewContext,
  getDigitalEmployeeMemorySummaryGridClass,
  groupDigitalEmployeeMemoriesBySource,
  formatDigitalEmployeeMemorySourceGroupLabel,
  getDigitalEmployeeMemorySourceGroupDescription,
  getMatchingFocusedDigitalEmployeeMemoryViewLabel,
  isFocusedDigitalEmployeeMemory,
  sortDigitalEmployeeMemories,
  getDigitalEmployeeMemorySummaryCards,
  summarizeDigitalEmployeeMemories,
} from "@/components/digital-employees/digital-employee-memory-list";

const sampleMemories = [
  {
    id: "memory_1",
    runId: "run_1",
    memoryType: "observation",
    summary: "系统已创建长期任务。",
    rationale: "该结果会影响后续数字员工行为",
    sourceType: "runtime_recommendation",
    status: "active",
    invalidatedAt: null,
    invalidatedBy: null,
    createdAt: new Date("2026-03-20T09:00:00.000Z"),
  },
  {
    id: "memory_2",
    runId: "run_2",
    memoryType: "observation",
    summary: "系统已更新数字员工设定。",
    rationale: "该治理动作会影响后续数字员工行为",
    sourceType: "manual_governance",
    status: "active",
    invalidatedAt: null,
    invalidatedBy: null,
    createdAt: new Date("2026-03-20T10:00:00.000Z"),
  },
  {
    id: "memory_3",
    runId: "run_3",
    memoryType: "observation",
    summary: "系统已在调度运行中再次验证任务输出。",
    rationale: "该结果会影响后续长期任务执行策略",
    sourceType: "runtime_recommendation",
    status: "active",
    invalidatedAt: null,
    invalidatedBy: null,
    createdAt: new Date("2026-03-20T11:00:00.000Z"),
  },
  {
    id: "memory_4",
    runId: "run_4",
    memoryType: "observation",
    summary: "这条长期记忆已被标记失效。",
    rationale: "该结论已过期，不应继续参与后续判断。",
    sourceType: "manual_governance",
    status: "invalidated",
    invalidatedAt: new Date("2026-03-20T12:00:00.000Z"),
    invalidatedBy: "user_admin",
    createdAt: new Date("2026-03-20T08:00:00.000Z"),
  },
];

describe("digital employee memory list helpers", () => {
  it("builds a compact memory summary for the page header", () => {
    expect(summarizeDigitalEmployeeMemories(sampleMemories)).toEqual({
      total: 4,
      observations: 4,
      runtimeRecommendations: 2,
      manualGovernance: 2,
      invalidated: 1,
      latestCreatedAt: new Date("2026-03-20T11:00:00.000Z"),
    });
  });

  it("builds summary cards from the memory summary", () => {
    expect(
      getDigitalEmployeeMemorySummaryCards(
        summarizeDigitalEmployeeMemories(sampleMemories)
      )
    ).toEqual([
      {
        label: "总记忆数",
        value: "4",
        secondary: null,
        quickView: "all",
      },
      {
        label: "观察类",
        value: "4",
        secondary: null,
        quickView: "observations",
      },
      {
        label: "运行时推荐",
        value: "2",
        secondary: null,
        quickView: "runtime_recommendation",
      },
      {
        label: "页面治理",
        value: "2",
        secondary: null,
        quickView: "manual_governance",
      },
      {
        label: "已失效",
        value: "1",
        secondary: "不再参与注入",
        quickView: "invalidated",
      },
      {
        label: "最近写入",
        value: "2026-03-20 11:00",
        secondary: "最近一条记忆",
        quickView: "recent",
      },
    ]);
  });

  it("filters memories by quick views", () => {
    expect(filterDigitalEmployeeMemories(sampleMemories, "all")).toHaveLength(4);
    expect(
      filterDigitalEmployeeMemories(sampleMemories, "observations").map(
        (memory) => memory.id
      )
    ).toEqual(["memory_1", "memory_2", "memory_3", "memory_4"]);
    expect(
      filterDigitalEmployeeMemories(
        sampleMemories,
        "runtime_recommendation"
      ).map((memory) => memory.id)
    ).toEqual(["memory_1", "memory_3"]);
    expect(
      filterDigitalEmployeeMemories(sampleMemories, "manual_governance").map(
        (memory) => memory.id
      )
    ).toEqual(["memory_2", "memory_4"]);
    expect(
      filterDigitalEmployeeMemories(sampleMemories, "invalidated").map(
        (memory) => memory.id
      )
    ).toEqual(["memory_4"]);
    expect(
      filterDigitalEmployeeMemories(
        sampleMemories,
        "recent",
        new Date("2026-03-20T10:30:00.000Z")
      ).map((memory) => memory.id)
    ).toEqual(["memory_1", "memory_2", "memory_3", "memory_4"]);
    expect(
      filterDigitalEmployeeMemories(
        sampleMemories,
        "recent",
        new Date("2026-03-21T12:30:00.000Z")
      )
    ).toHaveLength(0);
  });

  it("keeps the focused memory visible even when the current quick view would filter it out", () => {
    const olderFocusedMemory = {
      ...sampleMemories[0],
      id: "memory_older",
      createdAt: new Date("2026-03-18T10:00:00.000Z"),
    };

    expect(
      getVisibleDigitalEmployeeMemories(
        [olderFocusedMemory, sampleMemories[1]],
        "recent",
        "memory_older",
        new Date("2026-03-20T10:30:00.000Z")
      ).map((memory) => memory.id)
    ).toEqual(["memory_older", "memory_2"]);
  });

  it("detects when a focused memory is outside the current quick view", () => {
    const olderFocusedMemory = {
      ...sampleMemories[0],
      id: "memory_older",
      createdAt: new Date("2026-03-18T10:00:00.000Z"),
    };

    expect(
      isFocusedDigitalEmployeeMemoryOutsideQuickView(
        [olderFocusedMemory, sampleMemories[1]],
        "recent",
        "memory_older",
        new Date("2026-03-20T10:30:00.000Z")
      )
    ).toBe(true);

    expect(
      isFocusedDigitalEmployeeMemoryOutsideQuickView(
        sampleMemories,
        "recent",
        "memory_2",
        new Date("2026-03-20T10:30:00.000Z")
      )
    ).toBe(false);
  });

  it("builds an empty state for each quick view", () => {
    expect(getDigitalEmployeeMemoryEmptyState("all")).toEqual({
      title: "还没有长期记忆",
      description: "后续对话、治理动作和调度执行会在这里沉淀。",
      actionLabel: null,
    });

    expect(getDigitalEmployeeMemoryEmptyState("observations")).toEqual({
      title: "还没有观察类记忆",
      description: "当数字员工形成可复用的组织观察后，会在这里出现。",
      actionLabel: "查看全部记忆",
    });

    expect(getDigitalEmployeeMemoryEmptyState("runtime_recommendation")).toEqual({
      title: "还没有运行时推荐记忆",
      description: "当运行时建议沉淀成长期记忆后，会在这里出现。",
      actionLabel: "查看全部记忆",
    });

    expect(getDigitalEmployeeMemoryEmptyState("manual_governance")).toEqual({
      title: "还没有页面治理记忆",
      description: "当页面治理动作沉淀成长期记忆后，会在这里出现。",
      actionLabel: "查看全部记忆",
    });

    expect(getDigitalEmployeeMemoryEmptyState("invalidated")).toEqual({
      title: "还没有失效记忆",
      description: "当管理员标记长期记忆失效后，会在这里集中查看。",
      actionLabel: "查看全部记忆",
    });

    expect(getDigitalEmployeeMemoryEmptyState("recent")).toEqual({
      title: "最近 24 小时没有新记忆",
      description: "可以稍后再来看，或切回全部记忆查看历史沉淀。",
      actionLabel: "查看全部记忆",
    });
  });

  it("builds a readable current memory view label", () => {
    expect(getDigitalEmployeeMemoryCurrentViewLabel("all")).toBe("全部记忆");
    expect(getDigitalEmployeeMemoryCurrentViewLabel("observations")).toBe(
      "观察类"
    );
    expect(
      getDigitalEmployeeMemoryCurrentViewLabel("runtime_recommendation")
    ).toBe("运行时推荐");
    expect(getDigitalEmployeeMemoryCurrentViewLabel("manual_governance")).toBe(
      "页面治理"
    );
    expect(getDigitalEmployeeMemoryCurrentViewLabel("invalidated")).toBe(
      "已失效"
    );
    expect(getDigitalEmployeeMemoryCurrentViewLabel("recent")).toBe(
      "最近 24 小时"
    );
  });

  it("builds readable badges for memory cards", () => {
    expect(buildDigitalEmployeeMemoryBadges(sampleMemories[0])).toEqual([
      {
        label: "观察记忆",
        tone: "neutral",
      },
      {
        label: "运行时推荐",
        tone: "info",
      },
    ]);
    expect(buildDigitalEmployeeMemoryBadges(sampleMemories[1])).toEqual([
      {
        label: "观察记忆",
        tone: "neutral",
      },
      {
        label: "页面治理",
        tone: "info",
      },
    ]);
  });

  it("builds invalidated memory metadata helpers", () => {
    expect(buildDigitalEmployeeInvalidatedMemoryNote(sampleMemories[0])).toBeNull();
    expect(buildDigitalEmployeeInvalidatedMemoryNote(sampleMemories[3])).toBe(
      "失效时间：2026-03-20 12:00"
    );
    expect(
      buildDigitalEmployeeInvalidatedMemoryHref(
        "/console/digital-employees/employee_1/memories",
        "memory_4"
      )
    ).toBe(
      "/console/digital-employees/employee_1/memories?view=invalidated&focusMemory=memory_4"
    );
    expect(
      buildDigitalEmployeeReactivatedMemoryHref(
        "/console/digital-employees/employee_1/memories",
        sampleMemories[3]
      )
    ).toBe(
      "/console/digital-employees/employee_1/memories?view=manual_governance&focusMemory=memory_4"
    );
  });

  it("builds a failed run link when memory governance returns a persisted run id", () => {
    expect(
      buildDigitalEmployeeMemoryActionFailureState({
        employeeId: "employee_1",
        memoryId: "memory_1",
        memoryView: "runtime_recommendation",
        fallbackMessage: "记忆失效操作失败",
        payload: {
          error: "database unavailable",
          runId: "run_failed_1",
        },
      })
    ).toEqual({
      message: "database unavailable",
      failureRunHref:
        "/console/digital-employees/employee_1/runs?view=attention&attentionKind=failed&focusRun=run_failed_1&focusMemory=memory_1&focusMemoryView=runtime_recommendation",
    });
  });

  it("builds a source run link when memory has a source run", () => {
    expect(
      buildDigitalEmployeeMemorySourceLink(sampleMemories[0], "employee_1")
    ).toEqual({
      href: "/console/digital-employees/employee_1/runs?focusRun=run_1&focusMemoryView=runtime_recommendation",
      label: "来源运行 · run_1",
    });
    expect(
      buildDigitalEmployeeMemorySourceLink(
        sampleMemories[0],
        "employee_1",
        "memory_1"
      )
    ).toEqual({
      href: "/console/digital-employees/employee_1/runs?focusRun=run_1&focusMemory=memory_1&focusMemoryView=runtime_recommendation",
      label: "来源运行 · run_1",
    });
    expect(
      buildDigitalEmployeeMemorySourceLink(sampleMemories[3], "employee_1")
    ).toEqual({
      href: "/console/digital-employees/employee_1/runs?view=governance&governanceKind=memory&focusRun=run_4&focusMemoryView=manual_governance",
      label: "来源运行 · run_4",
    });
  });

  it("normalizes memory quick views from external input", () => {
    expect(resolveDigitalEmployeeMemoryQuickView("all")).toBe("all");
    expect(resolveDigitalEmployeeMemoryQuickView("observations")).toBe(
      "observations"
    );
    expect(resolveDigitalEmployeeMemoryQuickView("manual_governance")).toBe(
      "manual_governance"
    );
    expect(resolveDigitalEmployeeMemoryQuickView("runtime_recommendation")).toBe(
      "runtime_recommendation"
    );
    expect(resolveDigitalEmployeeMemoryQuickView("invalidated")).toBe(
      "invalidated"
    );
    expect(resolveDigitalEmployeeMemoryQuickView("recent")).toBe("recent");
    expect(resolveDigitalEmployeeMemoryQuickView("unknown")).toBe("all");
    expect(resolveDigitalEmployeeMemoryQuickView(null)).toBe("all");
  });

  it("builds memory view links that preserve the selected quick view", () => {
    expect(
      buildDigitalEmployeeMemoryViewHref(
        "/console/digital-employees/employee_1/memories",
        "all"
      )
    ).toBe("/console/digital-employees/employee_1/memories");
    expect(
      buildDigitalEmployeeMemoryViewHref(
        "/console/digital-employees/employee_1/memories",
        "observations"
      )
    ).toBe("/console/digital-employees/employee_1/memories?view=observations");
    expect(
      buildDigitalEmployeeMemoryViewHref(
        "/console/digital-employees/employee_1/memories",
        "manual_governance"
      )
    ).toBe(
      "/console/digital-employees/employee_1/memories?view=manual_governance"
    );
    expect(
      buildDigitalEmployeeMemoryViewHref(
        "/console/digital-employees/employee_1/memories",
        "runtime_recommendation"
      )
    ).toBe(
      "/console/digital-employees/employee_1/memories?view=runtime_recommendation"
    );
    expect(
      buildDigitalEmployeeMemoryViewHref(
        "/console/digital-employees/employee_1/memories",
        "recent"
      )
    ).toBe("/console/digital-employees/employee_1/memories?view=recent");
    expect(
      buildDigitalEmployeeMemoryViewHref(
        "/console/digital-employees/employee_1/memories",
        "recent",
        "memory_2"
      )
    ).toBe(
      "/console/digital-employees/employee_1/memories?view=recent&focusMemory=memory_2"
    );
  });

  it("builds quick view options with memory counts", () => {
    expect(
      getDigitalEmployeeMemoryQuickViewOptions(
        sampleMemories,
        new Date("2026-03-20T10:30:00.000Z")
      )
    ).toEqual([
      { value: "all", label: "全部记忆", count: 4 },
      { value: "observations", label: "观察类", count: 4 },
      { value: "runtime_recommendation", label: "运行时推荐", count: 2 },
      { value: "manual_governance", label: "页面治理", count: 2 },
      { value: "invalidated", label: "已失效", count: 1 },
      { value: "recent", label: "最近 24 小时", count: 4 },
    ]);
  });

  it("builds a readable context line for the current quick view", () => {
    expect(getDigitalEmployeeMemoryQuickViewContext("all")).toBe(
      "正在查看全部长期记忆。"
    );
    expect(getDigitalEmployeeMemoryQuickViewContext("observations")).toBe(
      "正在查看观察类长期记忆。"
    );
    expect(getDigitalEmployeeMemoryQuickViewContext("manual_governance")).toBe(
      "正在查看由页面治理沉淀下来的长期记忆。"
    );
    expect(getDigitalEmployeeMemoryQuickViewContext("runtime_recommendation")).toBe(
      "正在查看由运行时推荐沉淀下来的长期记忆。"
    );
    expect(getDigitalEmployeeMemoryQuickViewContext("invalidated")).toBe(
      "正在查看已被标记失效的长期记忆。"
    );
    expect(getDigitalEmployeeMemoryQuickViewContext("recent")).toBe(
      "正在查看最近 24 小时内新增的长期记忆。"
    );
  });

  it("chooses a responsive grid class that matches summary card count", () => {
    expect(
      getDigitalEmployeeMemorySummaryGridClass(
        getDigitalEmployeeMemorySummaryCards(
          summarizeDigitalEmployeeMemories(sampleMemories)
        )
      )
    ).toBe("md:grid-cols-2 xl:grid-cols-4");

    expect(
      getDigitalEmployeeMemorySummaryGridClass([
        { label: "A", value: "1", secondary: null, quickView: "all" },
        {
          label: "B",
          value: "1",
          secondary: null,
          quickView: "observations",
        },
        { label: "C", value: "1", secondary: null, quickView: "recent" },
      ])
    ).toBe("md:grid-cols-3");
  });

  it("groups visible memories by source type for easier scanning", () => {
    expect(
      groupDigitalEmployeeMemoriesBySource(sampleMemories).map((group) => ({
        key: group.key,
        count: group.memories.length,
      }))
    ).toEqual([
      { key: "runtime_recommendation", count: 2 },
      { key: "manual_governance", count: 2 },
    ]);

    expect(
      groupDigitalEmployeeMemoriesBySource(
        sampleMemories.filter(
          (memory) => memory.sourceType === "runtime_recommendation"
        )
      ).map((group) => group.key)
    ).toEqual(["runtime_recommendation"]);

    expect(
      groupDigitalEmployeeMemoriesBySource(
        sampleMemories.filter(
          (memory) => memory.sourceType === "manual_governance"
        )
      ).map((group) => group.key)
    ).toEqual(["manual_governance"]);
  });

  it("formats source group labels with memory counts", () => {
    expect(
      formatDigitalEmployeeMemorySourceGroupLabel("运行时推荐", 2)
    ).toBe("运行时推荐 (2)");
    expect(formatDigitalEmployeeMemorySourceGroupLabel("其他来源", 1)).toBe(
      "其他来源 (1)"
    );
  });

  it("describes each source group with readable context", () => {
    expect(
      getDigitalEmployeeMemorySourceGroupDescription("runtime_recommendation")
    ).toBe("由运行时推荐沉淀下来的长期记忆。");
    expect(
      getDigitalEmployeeMemorySourceGroupDescription("manual_governance")
    ).toBe("由页面治理动作沉淀下来的长期记忆。");
    expect(getDigitalEmployeeMemorySourceGroupDescription("other")).toBe(
      "来自其他来源的长期记忆。"
    );
  });

  it("sorts memories by createdAt descending", () => {
    expect(
      sortDigitalEmployeeMemories(sampleMemories).map((memory) => memory.id)
    ).toEqual(["memory_3", "memory_2", "memory_1", "memory_4"]);
  });

  it("detects and describes focused memories", () => {
    expect(isFocusedDigitalEmployeeMemory("memory_2", "memory_2")).toBe(true);
    expect(isFocusedDigitalEmployeeMemory("memory_2", "memory_1")).toBe(false);
    expect(buildFocusedDigitalEmployeeMemoryNotice(sampleMemories[1])).toBe(
      "已聚焦页面治理记忆 · memory_2"
    );
    expect(buildFocusedDigitalEmployeeMemoryNotice(sampleMemories[0])).toBe(
      "已聚焦运行时推荐记忆 · memory_1"
    );
    expect(buildFocusedDigitalEmployeeMemoryNotice(null)).toBeNull();
    expect(
      buildClearFocusedDigitalEmployeeMemoryHref(
        "/console/digital-employees/employee_1/memories",
        "recent"
      )
    ).toBe("/console/digital-employees/employee_1/memories?view=recent");
    expect(
      buildClearFocusedDigitalEmployeeMemoryHref(
        "/console/digital-employees/employee_1/memories",
        "all"
      )
    ).toBe("/console/digital-employees/employee_1/memories");
    expect(
      buildFocusedDigitalEmployeeMemoryRecoveryHref(
        "/console/digital-employees/employee_1/memories"
      )
    ).toBe("/console/digital-employees/employee_1/memories");
    expect(
      buildMatchingFocusedDigitalEmployeeMemoryViewHref(
        "/console/digital-employees/employee_1/memories",
        sampleMemories[0]
      )
    ).toBe(
      "/console/digital-employees/employee_1/memories?view=runtime_recommendation&focusMemory=memory_1"
    );
    expect(
      buildMatchingFocusedDigitalEmployeeMemoryViewHref(
        "/console/digital-employees/employee_1/memories",
        sampleMemories[1]
      )
    ).toBe(
      "/console/digital-employees/employee_1/memories?view=manual_governance&focusMemory=memory_2"
    );
    expect(
      buildMatchingFocusedDigitalEmployeeMemoryViewHref(
        "/console/digital-employees/employee_1/memories",
        sampleMemories[3]
      )
    ).toBe(
      "/console/digital-employees/employee_1/memories?view=invalidated&focusMemory=memory_4"
    );
    expect(
      getMatchingFocusedDigitalEmployeeMemoryViewLabel(sampleMemories[0])
    ).toBe("切换到运行时推荐视图");
    expect(
      getMatchingFocusedDigitalEmployeeMemoryViewLabel(sampleMemories[1])
    ).toBe("切换到页面治理视图");
    expect(
      getMatchingFocusedDigitalEmployeeMemoryViewLabel(sampleMemories[3])
    ).toBe("切换到已失效视图");
  });

  it("classifies focused memory state for existing and missing records", () => {
    expect(
      getFocusedDigitalEmployeeMemoryState(sampleMemories, "memory_2")
    ).toEqual({
      status: "found",
      memory: sampleMemories[1],
      notice: "已聚焦页面治理记忆 · memory_2",
    });

    expect(getFocusedDigitalEmployeeMemoryState(sampleMemories, "memory_missing")).toEqual({
      status: "missing",
      memory: null,
      notice: "来源记忆不存在或当前不可见 · memory_missing",
    });

    expect(getFocusedDigitalEmployeeMemoryState(sampleMemories, null)).toEqual({
      status: "none",
      memory: null,
      notice: null,
    });
  });

  it("builds a source run href for the currently focused memory", () => {
    expect(
      buildFocusedDigitalEmployeeMemoryRunHref("employee_1", sampleMemories[0])
    ).toBe(
      "/console/digital-employees/employee_1/runs?focusRun=run_1&focusMemory=memory_1&focusMemoryView=runtime_recommendation"
    );
    expect(
      buildFocusedDigitalEmployeeMemoryRunHref("employee_1", sampleMemories[3])
    ).toBe(
      "/console/digital-employees/employee_1/runs?view=governance&governanceKind=memory&focusRun=run_4&focusMemory=memory_4&focusMemoryView=manual_governance"
    );
    expect(
      buildFocusedDigitalEmployeeMemoryRunHref("employee_1", {
        ...sampleMemories[0],
        runId: null,
      })
    ).toBeNull();
  });
});
