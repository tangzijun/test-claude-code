import { afterEach, beforeEach, describe, expect, it, mock } from "bun:test";

const selectResults: unknown[][] = [];

const select = mock(() => {
  const result = selectResults.shift() ?? [];
  const chain = {
    from: mock(() => chain),
    innerJoin: mock(() => chain),
    leftJoin: mock(() => chain),
    where: mock(() => chain),
    orderBy: mock(() => chain),
    limit: mock(async () => result),
    then: (resolve: (value: unknown[]) => unknown) => Promise.resolve(resolve(result)),
  };

  return chain;
});

const db = {
  select,
};

mock.module("@/lib/db", () => ({
  db,
}));

const serviceModulePromise = import("@/lib/digital-employees/service");

describe("digital employee service read models", () => {
  beforeEach(() => {
    selectResults.length = 0;
  });

  afterEach(() => {
    select.mockClear();
  });

  it("includes latest task run context in the task list read model", async () => {
    selectResults.push(
      [{ orgId: "org_1", role: "owner" }],
      [
        {
          employeeId: "employee_1",
          employeeOrgId: "org_1",
          employeeName: "销售助理",
          employeeStatus: "active",
          employeeCreatedBy: "user_1",
          employeeCreatedAt: new Date("2026-03-20T00:00:00.000Z"),
          employeeUpdatedAt: new Date("2026-03-20T00:00:00.000Z"),
          personaId: "persona_1",
          personaVersion: 1,
          personaIdentity: "销售助理",
          personaResponsibilities: ["响应成员提问"],
          personaFocusAreas: ["销售"],
          personaCommunicationStyle: { tone: "direct" },
          personaAdminRules: { summary: "管理员可修改配置" },
          personaMemoryPreferences: { retain: ["组织观察"] },
          personaCreatedAt: new Date("2026-03-20T00:00:00.000Z"),
          personaCreatedBy: "user_1",
          adminUserId: "user_1",
          adminCapabilities: ["use", "task_manage", "persona_manage", "memory_manage"],
          creatorName: "Tang",
        },
      ],
      [
        {
          id: "task_1",
          employeeId: "employee_1",
          status: "active",
          taskType: "scheduled_insight_report",
          goal: "每天晚上给老板发团队洞察",
          scheduleType: "daily",
          scheduleConfig: { expression: "daily@21:00" },
          targetAudience: ["boss"],
          deliveryChannel: "email",
          contentScope: ["org_summary"],
          toolRequirements: ["email.send"],
          nextRunAt: new Date("2026-03-21T21:00:00.000Z"),
          lastRunAt: new Date("2026-03-20T21:00:00.000Z"),
          lastRunStatus: "failed",
          createdBy: "user_1",
          updatedBy: "user_1",
          createdAt: new Date("2026-03-20T00:00:00.000Z"),
          updatedAt: new Date("2026-03-20T00:00:00.000Z"),
        },
        {
          id: "task_2",
          employeeId: "employee_1",
          status: "paused",
          taskType: "scheduled_digest",
          goal: "每周同步团队摘要",
          scheduleType: "weekly",
          scheduleConfig: { expression: "weekly@10:00" },
          targetAudience: '["boss"]',
          deliveryChannel: "email",
          contentScope: '["team"]',
          toolRequirements: '["email.send"]',
          nextRunAt: null,
          lastRunAt: null,
          lastRunStatus: null,
          createdBy: "user_1",
          updatedBy: "user_1",
          createdAt: new Date("2026-03-19T00:00:00.000Z"),
          updatedAt: new Date("2026-03-19T00:00:00.000Z"),
        },
      ],
      [
        {
          id: "run_latest_failed",
          taskId: "task_1",
          resultSummary: "长期任务执行失败",
          resultPayload: {
            deliveryChannel: "email",
            deliveryId: "delivery_failed_1",
            deliveredAt: "2026-03-20T09:00:00.000Z",
          },
          errorMessage: "mail adapter unavailable",
          triggerType: "event_run",
          createdAt: new Date("2026-03-20T09:00:00.000Z"),
        },
        {
          id: "run_older",
          taskId: "task_1",
          resultSummary: "长期任务已按调度执行",
          resultPayload: {
            deliveryChannel: "email",
            deliveryId: "delivery_older_1",
            deliveredAt: "2026-03-20T08:00:00.000Z",
          },
          errorMessage: null,
          triggerType: "task_run",
          createdAt: new Date("2026-03-20T08:00:00.000Z"),
        },
      ]
    );

    const { listDigitalEmployeeTasks } = await serviceModulePromise;
    const result = await listDigitalEmployeeTasks("user_1", "employee_1");

    expect(result).not.toBeNull();
    expect(result?.viewer).toEqual({
      isAdmin: true,
      capabilities: ["use", "task_manage", "persona_manage", "memory_manage"],
    });
    expect(result?.tasks).toEqual([
      expect.objectContaining({
        id: "task_1",
        targetAudience: ["boss"],
        scheduleConfig: { expression: "daily@21:00" },
        contentScope: ["org_summary"],
        toolRequirements: ["email.send"],
        latestRunId: "run_latest_failed",
        latestRunSummary: "长期任务执行失败",
        latestRunResultPayload: {
          deliveryChannel: "email",
          deliveryId: "delivery_failed_1",
          deliveredAt: "2026-03-20T09:00:00.000Z",
        },
        latestRunError: "mail adapter unavailable",
        latestRunTriggerType: "event_run",
      }),
      expect.objectContaining({
        id: "task_2",
        targetAudience: ["boss"],
        contentScope: ["team"],
        toolRequirements: ["email.send"],
        latestRunId: null,
        latestRunSummary: null,
        latestRunResultPayload: null,
        latestRunError: null,
        latestRunTriggerType: null,
      }),
    ]);
  });

  it("returns memory read models with viewer capabilities and respects invalidation filtering", async () => {
    selectResults.push(
      [{ orgId: "org_1", role: "owner" }],
      [
        {
          employeeId: "employee_1",
          employeeOrgId: "org_1",
          employeeName: "销售助理",
          employeeStatus: "active",
          employeeCreatedBy: "user_1",
          employeeCreatedAt: new Date("2026-03-20T00:00:00.000Z"),
          employeeUpdatedAt: new Date("2026-03-20T00:00:00.000Z"),
          personaId: "persona_1",
          personaVersion: 1,
          personaIdentity: "销售助理",
          personaResponsibilities: ["响应成员提问"],
          personaFocusAreas: ["销售"],
          personaCommunicationStyle: { tone: "direct" },
          personaAdminRules: { summary: "管理员可修改配置" },
          personaMemoryPreferences: { retain: ["组织观察"] },
          personaCreatedAt: new Date("2026-03-20T00:00:00.000Z"),
          personaCreatedBy: "user_1",
          adminUserId: "user_1",
          adminCapabilities: ["use", "memory_manage"],
          creatorName: "Tang",
        },
      ],
      [
        {
          id: "memory_1",
          employeeId: "employee_1",
          runId: "run_1",
          memoryType: "observation",
          summary: "系统已创建长期任务。",
          rationale: "影响后续行为",
          sourceType: "runtime_recommendation",
          status: "active",
          invalidatedAt: null,
          invalidatedBy: null,
          createdBy: "user_1",
          createdAt: new Date("2026-03-20T08:00:00.000Z"),
        },
      ]
    );

    const { listDigitalEmployeeMemories } = await serviceModulePromise;
    const result = await listDigitalEmployeeMemories("user_1", "employee_1", 10, {
      includeInvalidated: false,
    });

    expect(result).not.toBeNull();
    expect(result?.viewer).toEqual({
      isAdmin: true,
      capabilities: ["use", "memory_manage"],
    });
    expect(result?.memories).toEqual([
      expect.objectContaining({
        id: "memory_1",
        runId: "run_1",
        sourceType: "runtime_recommendation",
        status: "active",
      }),
    ]);
  });

  it("hydrates run read models with related task goals and parsed audit payloads", async () => {
    selectResults.push(
      [{ orgId: "org_1", role: "owner" }],
      [
        {
          employeeId: "employee_1",
          employeeOrgId: "org_1",
          employeeName: "销售助理",
          employeeStatus: "active",
          employeeCreatedBy: "user_1",
          employeeCreatedAt: new Date("2026-03-20T00:00:00.000Z"),
          employeeUpdatedAt: new Date("2026-03-20T00:00:00.000Z"),
          personaId: "persona_1",
          personaVersion: 1,
          personaIdentity: "销售助理",
          personaResponsibilities: ["响应成员提问"],
          personaFocusAreas: ["销售"],
          personaCommunicationStyle: { tone: "direct" },
          personaAdminRules: { summary: "管理员可修改配置" },
          personaMemoryPreferences: { retain: ["组织观察"] },
          personaCreatedAt: new Date("2026-03-20T00:00:00.000Z"),
          personaCreatedBy: "user_1",
          adminUserId: "user_1",
          adminCapabilities: ["use", "task_manage"],
          creatorName: "Tang",
        },
      ],
      [
        {
          id: "run_1",
          employeeId: "employee_1",
          taskId: "task_1",
          triggerType: "task_run",
          status: "failed",
          truthState: "未完成",
          intentType: "task_delegation",
          draftType: "task_delegation",
          inputSummary: "执行长期任务",
          resultSummary: "长期任务执行失败",
          resultPayload: '{"goal":"每天晚上给老板发团队洞察"}',
          errorCode: "task_execution_failed",
          errorMessage: "mail adapter unavailable",
          triggeredBy: "user_1",
          startedAt: new Date("2026-03-20T09:00:00.000Z"),
          finishedAt: new Date("2026-03-20T09:01:00.000Z"),
          createdAt: new Date("2026-03-20T09:00:00.000Z"),
        },
      ],
      [
        {
          id: "audit_1",
          runId: "run_1",
          employeeId: "employee_1",
          eventType: "execution_failed",
          payload: '{"summary":"mail adapter unavailable"}',
          createdBy: "user_1",
          createdAt: new Date("2026-03-20T09:01:00.000Z"),
        },
      ],
      [
        {
          id: "task_1",
          goal: "每天晚上给老板发团队洞察",
        },
      ]
    );

    const { listDigitalEmployeeRuns } = await serviceModulePromise;
    const result = await listDigitalEmployeeRuns("user_1", "employee_1");

    expect(result).not.toBeNull();
    expect(result?.viewer).toEqual({
      isAdmin: true,
      capabilities: ["use", "task_manage"],
    });
    expect(result?.runs).toEqual([
      expect.objectContaining({
        id: "run_1",
        taskId: "task_1",
        taskGoal: "每天晚上给老板发团队洞察",
        resultPayload: {
          goal: "每天晚上给老板发团队洞察",
        },
        audits: [
          expect.objectContaining({
            id: "audit_1",
            eventType: "execution_failed",
            payload: {
              summary: "mail adapter unavailable",
            },
          }),
        ],
      }),
    ]);
  });
});
