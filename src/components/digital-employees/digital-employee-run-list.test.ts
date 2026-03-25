import { describe, expect, it } from "bun:test";
import {
  canResetDigitalEmployeeRunFilters,
  dedupeDigitalEmployeeRunAudits,
  getDigitalEmployeeRunCurrentViewLabel,
  getDigitalEmployeeRunFilterSummaryLabel,
  getDigitalEmployeeRunTaskFilterNotice,
  getDigitalEmployeeRunSummaryCardLabel,
  getDigitalEmployeeRunQuickViewOptions,
  getDigitalEmployeeRunGroupLinkTarget,
  getDigitalEmployeeRunGroupLinkLabel,
  isDigitalEmployeeRunGroupActive,
  getDigitalEmployeeRunAttentionOptions,
  buildFocusedDigitalEmployeeRunOutsideViewNotice,
  buildDigitalEmployeeRunEmptyState,
  getDigitalEmployeeRunGovernanceOptions,
  buildDigitalEmployeeRunViewHref,
  buildClearFocusedDigitalEmployeeRunHref,
  buildFocusedDigitalEmployeeRunMatchingViewLink,
  buildFocusedDigitalEmployeeRunMemoryLink,
  buildDigitalEmployeeRunTaskFilterBackHref,
  getFocusedDigitalEmployeeRunState,
  getVisibleDigitalEmployeeRuns,
  filterDigitalEmployeeRuns,
  filterDigitalEmployeeRunsByGovernanceKind,
  filterDigitalEmployeeRunsByAttentionKind,
  getFocusedDigitalEmployeeRunMemoryLinkLabel,
  getFocusedDigitalEmployeeRunNotice,
  isFocusedDigitalEmployeeRunOutsideQuickView,
  isDigitalEmployeeRunSummaryCardActive,
  getDigitalEmployeeRunSummaryCards,
  getDigitalEmployeeRunAttentionKind,
  getDigitalEmployeeRunAttentionReason,
  groupDigitalEmployeeRuns,
  isFocusedDigitalEmployeeRun,
  isAttentionDigitalEmployeeRun,
  summarizeDigitalEmployeeRuns,
} from "@/components/digital-employees/digital-employee-run-list";
import {
  resolveDigitalEmployeeRunAttentionKind,
  resolveDigitalEmployeeRunDraftType,
  resolveDigitalEmployeeRunGovernanceKind,
  resolveDigitalEmployeeRunQuickView,
  resolveDigitalEmployeeRunTriggerType,
  resolveDigitalEmployeeRunTruthState,
} from "@/lib/digital-employees/run-views";

const sampleRuns = [
  {
    id: "run_1",
    triggerType: "conversation_run",
    status: "completed",
    truthState: "已创建",
    intentType: "task_create_or_update",
    draftType: "task_delegation",
    resultSummary: "长期任务已创建",
    resultPayload: null,
    createdAt: new Date("2026-03-19T00:00:00.000Z"),
    audits: [],
  },
  {
    id: "run_2",
    triggerType: "event_run",
    status: "completed",
    truthState: "已创建",
    intentType: "identity_update",
    draftType: "identity_update",
    resultSummary: "数字员工设定已更新",
    resultPayload: null,
    createdAt: new Date("2026-03-20T01:00:00.000Z"),
    audits: [],
  },
  {
    id: "run_3",
    triggerType: "task_run",
    status: "completed",
    truthState: "已执行",
    intentType: "task_execution",
    draftType: null,
    resultSummary: "长期任务已按调度执行",
    resultPayload: null,
    createdAt: new Date("2026-03-20T02:00:00.000Z"),
    audits: [],
  },
  {
    id: "run_4",
    triggerType: "conversation_run",
    status: "failed",
    truthState: "未完成",
    intentType: "analysis",
    draftType: null,
    resultSummary: "执行失败",
    resultPayload: null,
    createdAt: new Date("2026-03-20T03:00:00.000Z"),
    audits: [],
  },
];

describe("digital employee run list helpers", () => {
  it("filters runs by truth state, draft type and trigger type", () => {
    const filtered = filterDigitalEmployeeRuns(sampleRuns, {
      truthState: "已创建",
      draftType: "task_delegation",
      triggerType: "conversation_run",
      taskId: "all",
      quickView: "all",
    });

    expect(filtered).toHaveLength(1);
    expect(filtered[0]?.id).toBe("run_1");
  });

  it("returns all runs when filters are set to all", () => {
    const filtered = filterDigitalEmployeeRuns(sampleRuns, {
      truthState: "all",
      draftType: "all",
      triggerType: "all",
      taskId: "all",
      quickView: "all",
    });

    expect(filtered).toHaveLength(4);
  });

  it("builds a compact summary for the current run set", () => {
    expect(summarizeDigitalEmployeeRuns(sampleRuns)).toEqual({
      total: 4,
      governance: 3,
      completed: 3,
      incomplete: 1,
      attention: 1,
    });
  });

  it("builds contextual empty states for run quick views", () => {
    expect(buildDigitalEmployeeRunEmptyState("attention")).toEqual({
      title: "当前没有需关注运行",
      description: "执行失败或长时间停滞的运行，会集中显示在这里。",
    });
    expect(buildDigitalEmployeeRunEmptyState("governance")).toEqual({
      title: "当前没有治理动作",
      description: "Persona、任务和记忆治理相关的运行，会集中显示在这里。",
    });
    expect(buildDigitalEmployeeRunEmptyState("recent")).toEqual({
      title: "最近 24 小时没有运行",
      description: "最近一天内的新运行，会集中显示在这里。",
    });
  });

  it("builds contextual empty states for governance sub-views", () => {
    expect(buildDigitalEmployeeRunEmptyState("governance", "memory")).toEqual({
      title: "当前没有记忆治理运行",
      description: "长期记忆的写入、失效和恢复，会集中显示在这里。",
    });
    expect(buildDigitalEmployeeRunEmptyState("governance", "task")).toEqual({
      title: "当前没有任务治理运行",
      description: "长期任务的创建、更新和执行，会集中显示在这里。",
    });
  });

  it("detects when the current run view can be reset back to all", () => {
    expect(
      canResetDigitalEmployeeRunFilters({
        truthState: "all",
        draftType: "all",
        triggerType: "all",
        taskId: "all",
        quickView: "all",
        attentionKind: "all",
        governanceKind: "all",
      })
    ).toBe(false);

    expect(
      canResetDigitalEmployeeRunFilters({
        truthState: "未完成",
        draftType: "all",
        triggerType: "all",
        taskId: "all",
        quickView: "all",
        attentionKind: "all",
        governanceKind: "all",
      })
    ).toBe(true);

    expect(
      canResetDigitalEmployeeRunFilters({
        truthState: "all",
        draftType: "all",
        triggerType: "all",
        taskId: "all",
        quickView: "governance",
        attentionKind: "all",
        governanceKind: "memory",
      })
    ).toBe(true);
  });

  it("maps run summary cards to quick views", () => {
    expect(
      getDigitalEmployeeRunSummaryCards(summarizeDigitalEmployeeRuns(sampleRuns))
    ).toEqual([
      {
        label: "总运行数",
        value: "4",
        quickView: "all",
      },
      {
        label: "治理动作",
        value: "3",
        quickView: "governance",
      },
      {
        label: "需关注",
        value: "1",
        quickView: "attention",
      },
    ]);
  });

  it("builds contextual summary card labels for active sub-views", () => {
    expect(
      getDigitalEmployeeRunSummaryCardLabel(
        "governance",
        "governance",
        "all",
        "memory"
      )
    ).toBe("治理动作 · 记忆治理");
    expect(
      getDigitalEmployeeRunSummaryCardLabel(
        "attention",
        "attention",
        "failed",
        "all"
      )
    ).toBe("需关注 · 执行失败");
    expect(
      getDigitalEmployeeRunSummaryCardLabel("all", "governance", "all", "task")
    ).toBe("总运行数");
  });

  it("builds a readable current run view label", () => {
    expect(getDigitalEmployeeRunCurrentViewLabel("all", "all", "all")).toBe(
      "全部运行"
    );
    expect(
      getDigitalEmployeeRunCurrentViewLabel("governance", "all", "memory")
    ).toBe("治理动作 · 记忆治理");
    expect(
      getDigitalEmployeeRunCurrentViewLabel("attention", "failed", "all")
    ).toBe("需关注 · 执行失败");
    expect(getDigitalEmployeeRunCurrentViewLabel("recent", "all", "all")).toBe(
      "最近 24 小时"
    );
  });

  it("builds a readable run filter summary label", () => {
    expect(
      getDigitalEmployeeRunFilterSummaryLabel({
        truthState: "all",
        draftType: "all",
        triggerType: "all",
        taskId: "all",
      })
    ).toBeNull();

    expect(
      getDigitalEmployeeRunFilterSummaryLabel({
        truthState: "未完成",
        draftType: "none",
        triggerType: "event_run",
        taskId: "task_1",
      })
    ).toBe(
      "附加筛选：truth state=未完成 · draft=无 draft · trigger=event_run · task=task_1"
    );
    expect(
      getDigitalEmployeeRunFilterSummaryLabel(
        {
          truthState: "all",
          draftType: "all",
          triggerType: "all",
          taskId: "task_1",
          quickView: "all",
          attentionKind: "all",
          governanceKind: "all",
        },
        "每天晚上12点给老板发团队洞察报告"
      )
    ).toBe("附加筛选：task=每天晚上12点给老板发团队洞察报告");
  });

  it("builds a readable task filter notice", () => {
    expect(getDigitalEmployeeRunTaskFilterNotice("all")).toBeNull();
    expect(getDigitalEmployeeRunTaskFilterNotice("task_1")).toBe(
      "正在查看任务相关运行 · task_1"
    );
    expect(
      getDigitalEmployeeRunTaskFilterNotice(
        "task_1",
        "每天晚上12点给老板发团队洞察报告"
      )
    ).toBe("正在查看任务相关运行 · 每天晚上12点给老板发团队洞察报告");
    expect(buildDigitalEmployeeRunTaskFilterBackHref("employee_1", "task_1")).toBe(
      "/console/digital-employees/employee_1/tasks?focusTask=task_1"
    );
    expect(
      buildDigitalEmployeeRunTaskFilterBackHref("employee_1", "task_1", {
        status: "failed",
      })
    ).toBe(
      "/console/digital-employees/employee_1/tasks?view=attention&attentionKind=failed&focusTask=task_1"
    );
    expect(buildDigitalEmployeeRunTaskFilterBackHref("employee_1", "all")).toBeNull();
  });

  it("filters runs by task id when provided", () => {
    const filtered = filterDigitalEmployeeRuns(
      sampleRuns.map((run, index) => ({
        ...run,
        taskId: index === 0 || index === 2 ? "task_1" : null,
      })),
      {
        truthState: "all",
        draftType: "all",
        triggerType: "all",
        taskId: "task_1",
        quickView: "all",
      }
    );

    expect(filtered.map((run) => run.id)).toEqual(["run_1", "run_3"]);
  });

  it("detects when a run summary card matches the active quick view", () => {
    expect(isDigitalEmployeeRunSummaryCardActive("all", "all")).toBe(true);
    expect(isDigitalEmployeeRunSummaryCardActive("all", "governance")).toBe(
      false
    );
    expect(
      isDigitalEmployeeRunSummaryCardActive("governance", "governance")
    ).toBe(true);
  });

  it("builds quick view options with counts", () => {
    expect(
      getDigitalEmployeeRunQuickViewOptions(
        sampleRuns,
        new Date("2026-03-20T12:00:00.000Z")
      )
    ).toEqual([
      { value: "all", label: "全部运行", count: 4 },
      { value: "governance", label: "只看治理动作", count: 3 },
      { value: "recent", label: "最近 24 小时", count: 3 },
      { value: "attention", label: "需关注", count: 1 },
    ]);
  });

  it("counts governance actions independently from completed runs", () => {
    const summary = summarizeDigitalEmployeeRuns([
      {
        ...sampleRuns[3],
        id: "run_failed_governance",
        draftType: "task_delegation",
      },
      {
        ...sampleRuns[3],
        id: "run_failed_system",
      },
    ]);

    expect(summary).toEqual({
      total: 2,
      governance: 1,
      completed: 0,
      incomplete: 2,
      attention: 2,
    });
    expect(getDigitalEmployeeRunSummaryCards(summary)[1]).toEqual({
      label: "治理动作",
      value: "1",
      quickView: "governance",
    });
  });

  it("groups runs into task, persona and system sections", () => {
    expect(groupDigitalEmployeeRuns(sampleRuns)).toEqual([
      {
        key: "task",
        label: "任务治理",
        runs: [sampleRuns[0], sampleRuns[2]],
      },
      {
        key: "persona",
        label: "Persona 治理",
        runs: [sampleRuns[1]],
      },
      {
        key: "system",
        label: "系统运行",
        runs: [sampleRuns[3]],
      },
    ]);
  });

  it("maps run groups to governance sub-view targets", () => {
    expect(getDigitalEmployeeRunGroupLinkTarget("task")).toEqual({
      quickView: "governance",
      governanceKind: "task",
    });
    expect(getDigitalEmployeeRunGroupLinkTarget("memory")).toEqual({
      quickView: "governance",
      governanceKind: "memory",
    });
    expect(getDigitalEmployeeRunGroupLinkTarget("system")).toEqual({
      quickView: "governance",
      governanceKind: "system",
    });
  });

  it("builds readable labels for run group navigation buttons", () => {
    expect(getDigitalEmployeeRunGroupLinkLabel("task")).toBe("查看任务治理分组");
    expect(getDigitalEmployeeRunGroupLinkLabel("memory")).toBe("查看记忆治理分组");
    expect(getDigitalEmployeeRunGroupLinkLabel("system")).toBe("查看系统运行分组");
  });

  it("detects when a run group matches the active governance sub-view", () => {
    expect(isDigitalEmployeeRunGroupActive("governance", "task", "task")).toBe(
      true
    );
    expect(
      isDigitalEmployeeRunGroupActive("governance", "task", "memory")
    ).toBe(false);
    expect(isDigitalEmployeeRunGroupActive("all", "all", "task")).toBe(false);
  });

  it("groups memory governance runs separately from generic system runs", () => {
    const memoryRun = {
      ...sampleRuns[3],
      id: "run_memory",
      intentType: "memory_update",
      audits: [
        {
          id: "audit_memory",
          eventType: "memory_invalidated",
          payload: {
            memoryId: "memory_1",
          },
          createdAt: new Date("2026-03-20T10:10:00.000Z"),
        },
      ],
    };

    expect(groupDigitalEmployeeRuns([memoryRun, sampleRuns[3]])).toEqual([
      {
        key: "memory",
        label: "记忆治理",
        runs: [memoryRun],
      },
      {
        key: "system",
        label: "系统运行",
        runs: [sampleRuns[3]],
      },
    ]);
  });

  it("dedupes adjacent identical audit events for display", () => {
    const audits = [
      {
        id: "audit_1",
        eventType: "tool_invoked",
        payload: { toolKey: "task.update", goal: "更新已有长期任务" },
        createdAt: new Date("2026-03-20T10:00:00.000Z"),
      },
      {
        id: "audit_2",
        eventType: "tool_invoked",
        payload: { toolKey: "task.update", goal: "更新已有长期任务" },
        createdAt: new Date("2026-03-20T10:00:01.000Z"),
      },
      {
        id: "audit_3",
        eventType: "truth_rendered",
        payload: { truthState: "已创建" },
        createdAt: new Date("2026-03-20T10:00:02.000Z"),
      },
    ];

    expect(dedupeDigitalEmployeeRunAudits(audits)).toEqual([
      audits[0],
      audits[2],
    ]);
  });

  it("includes memory governance runs in the governance quick view and summary", () => {
    const memoryRun = {
      ...sampleRuns[3],
      id: "run_memory",
      triggerType: "event_run",
      status: "completed",
      truthState: "已创建",
      intentType: "memory_update",
      audits: [
        {
          id: "audit_memory",
          eventType: "memory_invalidated",
          payload: {
            memoryId: "memory_1",
          },
          createdAt: new Date("2026-03-20T10:10:00.000Z"),
        },
      ],
    };

    const runs = [...sampleRuns, memoryRun];
    const filtered = filterDigitalEmployeeRuns(runs, {
      truthState: "all",
      draftType: "all",
      triggerType: "all",
      taskId: "all",
      quickView: "governance",
    });

    expect(filtered.map((run) => run.id)).toEqual([
      "run_1",
      "run_2",
      "run_3",
      "run_memory",
    ]);
    expect(summarizeDigitalEmployeeRuns(runs).governance).toBe(4);
  });

  it("includes employee rename runs in the governance quick view and summary", () => {
    const renameRun = {
      ...sampleRuns[0]!,
      id: "run_rename",
      triggerType: "event_run",
      intentType: "employee_update",
      draftType: null,
      audits: [
        {
          id: "audit_rename",
          eventType: "employee_renamed",
          payload: {
            previousName: "销售洞察助理",
            nextName: "组织观察助手",
          },
          createdAt: new Date("2026-03-20T11:00:00.000Z"),
        },
      ],
    };

    const governanceRuns = filterDigitalEmployeeRuns([...sampleRuns, renameRun], {
      truthState: "all",
      draftType: "all",
      triggerType: "all",
      taskId: "all",
      quickView: "governance",
    });

    expect(governanceRuns.map((run) => run.id)).toContain("run_rename");
    expect(summarizeDigitalEmployeeRuns([...sampleRuns, renameRun]).governance).toBe(4);
  });

  it("supports governance quick view", () => {
    const filtered = filterDigitalEmployeeRuns(sampleRuns, {
      truthState: "all",
      draftType: "all",
      triggerType: "all",
      taskId: "all",
      quickView: "governance",
    });

    expect(filtered.map((run) => run.id)).toEqual(["run_1", "run_2", "run_3"]);
  });

  it("supports secondary governance filtering", () => {
    const memoryRun = {
      ...sampleRuns[3],
      id: "run_memory",
      triggerType: "event_run",
      status: "completed",
      truthState: "已创建",
      intentType: "memory_update",
      audits: [
        {
          id: "audit_memory",
          eventType: "memory_invalidated",
          payload: {
            memoryId: "memory_1",
          },
          createdAt: new Date("2026-03-20T10:10:00.000Z"),
        },
      ],
    };

    const governanceRuns = filterDigitalEmployeeRuns([...sampleRuns, memoryRun], {
      truthState: "all",
      draftType: "all",
      triggerType: "all",
      taskId: "all",
      quickView: "governance",
    });

    expect(
      filterDigitalEmployeeRunsByGovernanceKind(governanceRuns, "memory").map(
        (run) => run.id
      )
    ).toEqual(["run_memory"]);
    expect(
      filterDigitalEmployeeRunsByGovernanceKind(governanceRuns, "task").map(
        (run) => run.id
      )
    ).toEqual(["run_1", "run_3"]);
  });

  it("builds governance filter options with counts", () => {
    const memoryRun = {
      ...sampleRuns[3],
      id: "run_memory",
      triggerType: "event_run",
      status: "completed",
      truthState: "已创建",
      intentType: "memory_update",
      audits: [
        {
          id: "audit_memory",
          eventType: "memory_invalidated",
          payload: {
            memoryId: "memory_1",
          },
          createdAt: new Date("2026-03-20T10:10:00.000Z"),
        },
      ],
    };

    expect(
      getDigitalEmployeeRunGovernanceOptions([...sampleRuns, memoryRun])
    ).toEqual([
      { value: "all", label: "全部治理", count: 4 },
      { value: "task", label: "任务治理", count: 2 },
      { value: "persona", label: "Persona 治理", count: 1 },
      { value: "memory", label: "记忆治理", count: 1 },
      { value: "system", label: "系统运行", count: 0 },
    ]);
  });

  it("supports recent quick view", () => {
    const filtered = filterDigitalEmployeeRuns(
      sampleRuns,
      {
        truthState: "all",
        draftType: "all",
        triggerType: "all",
        taskId: "all",
        quickView: "recent",
      },
      new Date("2026-03-20T12:00:00.000Z")
    );

    expect(filtered.map((run) => run.id)).toEqual(["run_2", "run_3", "run_4"]);
  });

  it("detects attention runs and their reasons", () => {
    expect(isAttentionDigitalEmployeeRun(sampleRuns[3])).toBe(true);
    expect(getDigitalEmployeeRunAttentionKind(sampleRuns[3])).toBe("failed");
    expect(getDigitalEmployeeRunAttentionReason(sampleRuns[3])).toBe(
      "运行执行失败，建议检查本次执行链路。"
    );
  });

  it("supports attention quick view and secondary attention filtering", () => {
    const runs = [
      ...sampleRuns,
      {
        id: "run_5",
        triggerType: "event_run",
        status: "executing",
        truthState: "未完成",
        intentType: "task_execution",
        draftType: null,
        resultSummary: "正在执行中",
        resultPayload: null,
        createdAt: new Date("2026-03-20T00:00:00.000Z"),
        audits: [],
      },
    ];

    const attentionRuns = filterDigitalEmployeeRuns(
      runs,
      {
        truthState: "all",
        draftType: "all",
        triggerType: "all",
        taskId: "all",
        quickView: "attention",
      },
      new Date("2026-03-20T12:00:00.000Z")
    );

    expect(attentionRuns.map((run) => run.id)).toEqual(["run_4", "run_5"]);
    expect(
      filterDigitalEmployeeRunsByAttentionKind(
        attentionRuns,
        "stalled",
        new Date("2026-03-20T12:00:00.000Z")
      ).map((run) => run.id)
    ).toEqual(["run_5"]);
  });

  it("builds attention filter options with counts", () => {
    const runs = [
      ...sampleRuns,
      {
        id: "run_5",
        triggerType: "event_run",
        status: "executing",
        truthState: "未完成",
        intentType: "task_execution",
        draftType: null,
        resultSummary: "正在执行中",
        resultPayload: null,
        createdAt: new Date("2026-03-20T00:00:00.000Z"),
        audits: [],
      },
    ];

    expect(
      getDigitalEmployeeRunAttentionOptions(
        runs,
        new Date("2026-03-20T12:00:00.000Z")
      )
    ).toEqual([
      { value: "all", label: "全部原因", count: 2 },
      { value: "failed", label: "执行失败", count: 1 },
      { value: "stalled", label: "执行停滞", count: 1 },
    ]);
  });

  it("detects whether a run should be highlighted as a focused source run", () => {
    expect(isFocusedDigitalEmployeeRun("run_2", "run_2")).toBe(true);
    expect(isFocusedDigitalEmployeeRun("run_2", "run_1")).toBe(false);
    expect(isFocusedDigitalEmployeeRun("run_2", null)).toBe(false);
  });

  it("builds a readable focus notice for source runs", () => {
    expect(getFocusedDigitalEmployeeRunNotice("run_2")).toBe(
      "已聚焦来源运行 · run_2"
    );
    expect(getFocusedDigitalEmployeeRunNotice("run_2", "memory_2")).toBe(
      "已聚焦来源运行 · run_2（来自记忆 memory_2）"
    );
    expect(getFocusedDigitalEmployeeRunNotice(null, "memory_2")).toBe(
      "已聚焦来源记忆 · memory_2"
    );
    expect(getFocusedDigitalEmployeeRunNotice(null)).toBeNull();
  });

  it("builds contextual notices when a focused run is preserved outside the current sub-view", () => {
    expect(
      buildFocusedDigitalEmployeeRunOutsideViewNotice("governance", "memory")
    ).toBe("这条运行不属于当前记忆治理视图，已临时保留在列表顶部。");
    expect(
      buildFocusedDigitalEmployeeRunOutsideViewNotice("attention", "all")
    ).toBe("这条运行不属于当前需关注视图，已临时保留在列表顶部。");
    expect(
      buildFocusedDigitalEmployeeRunOutsideViewNotice("recent", "all")
    ).toBe("这条运行不属于当前筛选视图，已临时保留在列表顶部。");
  });

  it("marks missing focused runs as unavailable", () => {
    expect(
      getFocusedDigitalEmployeeRunState(sampleRuns, "run_missing", "memory_2")
    ).toEqual({
      status: "missing",
      notice: "来源运行不存在或当前不可见 · run_missing",
    });
  });

  it("builds a memory back-link for focused source runs", () => {
    expect(
      buildFocusedDigitalEmployeeRunMemoryLink(
        "employee_1",
        "memory_2",
        "runtime_recommendation"
      )
    ).toBe(
      "/console/digital-employees/employee_1/memories?view=runtime_recommendation&focusMemory=memory_2"
    );
    expect(buildFocusedDigitalEmployeeRunMemoryLink("employee_1", null)).toBeNull();
  });

  it("builds a matching governance sub-view link for a focused run", () => {
    expect(
      buildFocusedDigitalEmployeeRunMatchingViewLink(
        "/console/digital-employees/employee_1/runs",
        new URLSearchParams("view=governance&governanceKind=task&focusRun=run_2"),
        sampleRuns[1],
        new Date("2026-03-20T12:00:00.000Z")
      )
    ).toEqual({
      href: "/console/digital-employees/employee_1/runs?view=governance&governanceKind=persona&focusRun=run_2",
      label: "切换到 Persona 治理视图",
    });
  });

  it("builds a matching attention sub-view link for a focused run", () => {
    expect(
      buildFocusedDigitalEmployeeRunMatchingViewLink(
        "/console/digital-employees/employee_1/runs",
        new URLSearchParams("view=attention&attentionKind=stalled&focusRun=run_4"),
        sampleRuns[3],
        new Date("2026-03-20T12:00:00.000Z")
      )
    ).toEqual({
      href: "/console/digital-employees/employee_1/runs?view=attention&attentionKind=failed&focusRun=run_4",
      label: "切换到执行失败视图",
    });
  });

  it("builds a clear-focus href while preserving current run filters", () => {
    expect(
      buildClearFocusedDigitalEmployeeRunHref(
        "/console/digital-employees/employee_1/runs",
        new URLSearchParams(
          "view=governance&attentionKind=failed&focusRun=run_2&focusMemory=memory_2&focusMemoryView=runtime_recommendation"
        )
      )
    ).toBe(
      "/console/digital-employees/employee_1/runs?view=governance&attentionKind=failed"
    );
  });

  it("drops stale attention filters when switching away from attention quick view", () => {
    expect(
      buildDigitalEmployeeRunViewHref(
        "/console/digital-employees/employee_1/runs",
        new URLSearchParams("view=attention&attentionKind=failed"),
        "all",
        "failed"
      )
    ).toBe("/console/digital-employees/employee_1/runs");
    expect(
      buildDigitalEmployeeRunViewHref(
        "/console/digital-employees/employee_1/runs",
        new URLSearchParams("view=governance&focusRun=run_2"),
        "attention",
        "stalled",
        "all"
      )
    ).toBe(
      "/console/digital-employees/employee_1/runs?view=attention&focusRun=run_2&attentionKind=stalled"
    );
  });

  it("preserves governance kind only inside governance quick view", () => {
    expect(
      buildDigitalEmployeeRunViewHref(
        "/console/digital-employees/employee_1/runs",
        new URLSearchParams("view=governance&governanceKind=memory"),
        "governance",
        "all",
        "memory"
      )
    ).toBe(
      "/console/digital-employees/employee_1/runs?view=governance&governanceKind=memory"
    );
    expect(
      buildDigitalEmployeeRunViewHref(
        "/console/digital-employees/employee_1/runs",
        new URLSearchParams("view=governance&governanceKind=memory"),
        "all",
        "all",
        "memory"
      )
    ).toBe("/console/digital-employees/employee_1/runs");
  });

  it("preserves run filter query params and clears stale values", () => {
    expect(
      buildDigitalEmployeeRunViewHref(
        "/console/digital-employees/employee_1/runs",
        new URLSearchParams("view=governance&governanceKind=memory"),
        "attention",
        "failed",
        "all",
        "未完成",
        "none",
        "event_run"
      )
    ).toBe(
      "/console/digital-employees/employee_1/runs?view=attention&attentionKind=failed&truthState=%E6%9C%AA%E5%AE%8C%E6%88%90&draftType=none&triggerType=event_run"
    );

    expect(
      buildDigitalEmployeeRunViewHref(
        "/console/digital-employees/employee_1/runs",
        new URLSearchParams(
          "view=attention&attentionKind=failed&truthState=%E6%9C%AA%E5%AE%8C%E6%88%90&draftType=none&triggerType=event_run"
        ),
        "all",
        "all",
        "all"
      )
    ).toBe("/console/digital-employees/employee_1/runs");
  });

  it("builds a readable memory back-link label for the focused source view", () => {
    expect(
      getFocusedDigitalEmployeeRunMemoryLinkLabel(
        "memory_2",
        "runtime_recommendation"
      )
    ).toBe("返回运行时推荐记忆 memory_2");
    expect(
      getFocusedDigitalEmployeeRunMemoryLinkLabel("memory_2", "observations")
    ).toBe("返回观察类记忆 memory_2");
    expect(
      getFocusedDigitalEmployeeRunMemoryLinkLabel("memory_2", "manual_governance")
    ).toBe("返回页面治理记忆 memory_2");
    expect(getFocusedDigitalEmployeeRunMemoryLinkLabel("memory_2", "recent")).toBe(
      "返回最近记忆 memory_2"
    );
    expect(getFocusedDigitalEmployeeRunMemoryLinkLabel("memory_2", null)).toBe(
      "返回记忆 memory_2"
    );
    expect(getFocusedDigitalEmployeeRunMemoryLinkLabel(null, null)).toBe(
      "返回记忆"
    );
  });

  it("resolves run quick views and attention kinds from url params", () => {
    expect(resolveDigitalEmployeeRunQuickView("recent")).toBe("recent");
    expect(resolveDigitalEmployeeRunQuickView("bad")).toBe("all");
    expect(resolveDigitalEmployeeRunAttentionKind("failed")).toBe("failed");
    expect(resolveDigitalEmployeeRunAttentionKind("bad")).toBe("all");
    expect(resolveDigitalEmployeeRunGovernanceKind("memory")).toBe("memory");
    expect(resolveDigitalEmployeeRunGovernanceKind("bad")).toBe("all");
    expect(resolveDigitalEmployeeRunTruthState("已执行")).toBe("已执行");
    expect(resolveDigitalEmployeeRunTruthState("bad")).toBe("all");
    expect(resolveDigitalEmployeeRunDraftType("identity_update")).toBe(
      "identity_update"
    );
    expect(resolveDigitalEmployeeRunDraftType("bad")).toBe("all");
    expect(resolveDigitalEmployeeRunTriggerType("task_run")).toBe("task_run");
    expect(resolveDigitalEmployeeRunTriggerType("bad")).toBe("all");
  });

  it("keeps a focused run visible when the current quick view would filter it out", () => {
    const baseFilteredRuns = filterDigitalEmployeeRuns(
      sampleRuns,
      {
        truthState: "all",
        draftType: "all",
        triggerType: "all",
        quickView: "attention",
      },
      new Date("2026-03-20T12:00:00.000Z")
    );
    const visibleRuns = getVisibleDigitalEmployeeRuns(
      baseFilteredRuns,
      sampleRuns,
      "failed",
      "run_1",
      new Date("2026-03-20T12:00:00.000Z")
    );

    expect(visibleRuns.map((run) => run.id)).toEqual(["run_1", "run_4"]);
    expect(
      isFocusedDigitalEmployeeRunOutsideQuickView(
        baseFilteredRuns,
        "attention",
        "failed",
        "all",
        "run_1",
        new Date("2026-03-20T12:00:00.000Z")
      )
    ).toBe(true);
  });

  it("detects when a focused run falls outside the current governance sub-view", () => {
    const memoryRun = {
      ...sampleRuns[3],
      id: "run_memory",
      triggerType: "event_run",
      status: "completed",
      truthState: "已创建",
      intentType: "memory_update",
      audits: [
        {
          id: "audit_memory",
          eventType: "memory_invalidated",
          payload: {
            memoryId: "memory_1",
          },
          createdAt: new Date("2026-03-20T10:10:00.000Z"),
        },
      ],
    };

    const governanceRuns = filterDigitalEmployeeRuns([...sampleRuns, memoryRun], {
      truthState: "all",
      draftType: "all",
      triggerType: "all",
      taskId: "all",
      quickView: "governance",
    });

    expect(
      isFocusedDigitalEmployeeRunOutsideQuickView(
        governanceRuns,
        "governance",
        "all",
        "memory",
        "run_1"
      )
    ).toBe(true);
    expect(
      isFocusedDigitalEmployeeRunOutsideQuickView(
        governanceRuns,
        "governance",
        "all",
        "memory",
        "run_memory"
      )
    ).toBe(false);
  });
});
