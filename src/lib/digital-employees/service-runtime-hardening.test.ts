import { afterEach, beforeEach, describe, expect, it, mock } from "bun:test";
import {
  registerDigitalEmployeeEmailToolExecutor,
  resetDigitalEmployeeEmailDeliveryAdapter,
  setDigitalEmployeeEmailDeliveryAdapter,
} from "@/lib/digital-employees/email-delivery";
import { DigitalEmployeeError } from "@/lib/digital-employees/errors";
import {
  registerDigitalEmployeeAdapterToolExecutor,
  resetDigitalEmployeeAdapterToolExecutors,
} from "@/lib/digital-employees/tools/executor";

const selectResults: unknown[][] = [];
const insertedValues: unknown[] = [];
let failDecideIntent = false;
let transactionFailuresRemaining = 0;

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

const transactionFailureQueue: boolean[] = [];

const transaction = mock(async (callback: (tx: typeof txClient) => Promise<void>) => {
  const shouldFail = transactionFailureQueue.length > 0
    ? transactionFailureQueue.shift()
    : transactionFailuresRemaining > 0;

  if (transactionFailureQueue.length === 0 && transactionFailuresRemaining > 0) {
    transactionFailuresRemaining -= 1;
  }

  if (shouldFail) {
    throw new Error("write failed");
  }

  await callback(txClient);
});

const txClient = {
  select: mock(() => {
    const result = selectResults.shift() ?? [];
    const chain = {
      from: mock(() => chain),
      where: mock(() => chain),
      orderBy: mock(async () => result),
      then: (resolve: (value: unknown[]) => unknown) => Promise.resolve(resolve(result)),
    };

    return chain;
  }),
  insert: mock(() => ({
    values: mock(async (payload: unknown) => {
      insertedValues.push(payload);
    }),
  })),
  update: mock(() => ({
    set: mock((payload: unknown) => ({
      where: mock(async () => {
        insertedValues.push({
          type: "update",
          payload,
        });
      }),
    })),
  })),
};

const db = {
  select,
  transaction,
};

const decideIntent = mock(async () => {
  if (failDecideIntent) {
    throw new Error("llm gateway unavailable");
  }

  return {
    intentType: "conversation",
    confidence: 0.95,
    requiresAdmin: false,
    requiresClarification: false,
    clarificationQuestion: null,
    needsTools: false,
    needsMemory: false,
    riskLevel: "low",
  };
});

const draftIdentityUpdate = mock(async () => null);
const draftTaskDelegation = mock(async () => null);
const postActionReason = mock(async ({ truthState, reason }: { truthState: string; reason: string }) => ({
  truthStateRecommendation: {
    state: truthState,
    reason,
  },
  memoryWriteRecommendation: {
    shouldWrite: false,
    memoryType: null,
    summary: null,
    rationale: null,
  },
}));

const loadDigitalEmployeeContext = mock((input: Record<string, unknown>) => ({
  persona: input.persona,
  actor: input.actor,
  tools: input.tools,
  memory: input.memorySummaries,
}));

const routeDigitalEmployeeInput = mock((input: { message: string }) => ({
  triggerType: "conversation",
  message: {
    content: input.message,
  },
}));

const sendDigitalEmployeeEmail = mock(async () => ({
  deliveryId: "delivery_1",
  channel: "email",
  deliveredAt: "2026-03-21T01:00:00.000Z",
}));

mock.module("@/lib/db", () => ({
  db,
}));

mock.module("@/lib/digital-employees/kernel", () => ({
  decideIntent,
  draftIdentityUpdate,
  draftTaskDelegation,
  postActionReason,
}));

mock.module("@/lib/digital-employees/runtime/context-loader", () => ({
  loadDigitalEmployeeContext,
}));

mock.module("@/lib/digital-employees/runtime/input-router", () => ({
  routeDigitalEmployeeInput,
}));

const serviceModulePromise = import("@/lib/digital-employees/service");

describe("digital employee service runtime hardening", () => {
  const consoleError = mock(() => {});

  beforeEach(() => {
    selectResults.length = 0;
    insertedValues.length = 0;
    failDecideIntent = false;
    transactionFailuresRemaining = 0;
    transactionFailureQueue.length = 0;
    console.error = consoleError;
    resetDigitalEmployeeAdapterToolExecutors();
    registerDigitalEmployeeEmailToolExecutor();
    setDigitalEmployeeEmailDeliveryAdapter(sendDigitalEmployeeEmail);
  });

  afterEach(() => {
    select.mockClear();
    transaction.mockClear();
    txClient.insert.mockClear();
    txClient.update.mockClear();
    txClient.select.mockClear();
    decideIntent.mockClear();
    draftIdentityUpdate.mockClear();
    draftTaskDelegation.mockClear();
    postActionReason.mockClear();
    loadDigitalEmployeeContext.mockClear();
    routeDigitalEmployeeInput.mockClear();
    sendDigitalEmployeeEmail.mockClear();
    consoleError.mockClear();
    resetDigitalEmployeeAdapterToolExecutors();
    resetDigitalEmployeeEmailDeliveryAdapter();
  });

  it("persists a failed chat run when runtime execution fails before the main transaction", async () => {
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
      []
    );
    failDecideIntent = true;

    const { executeAndPersistDigitalEmployeeChat } = await serviceModulePromise;
    const thrown = await executeAndPersistDigitalEmployeeChat({
      userId: "user_1",
      employeeId: "employee_1",
      message: "你好",
    }).catch((error) => error);

    expect(thrown).toBeInstanceOf(DigitalEmployeeError);
    expect(thrown).toMatchObject({
      code: "runtime_execution_failed",
      message: "llm gateway unavailable",
    });
    expect(typeof thrown.details?.runId).toBe("string");
    expect(insertedValues[0]).toMatchObject({
      id: thrown.details?.runId,
      employeeId: "employee_1",
      errorCode: "runtime_execution_failed",
      errorMessage: "llm gateway unavailable",
      status: "failed",
    });
    expect(insertedValues[1]).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          runId: thrown.details?.runId,
          eventType: "execution_failed",
        }),
      ])
    );
    expect(consoleError).toHaveBeenCalledWith(
      "[digital-employees] chat execution failed for employee_1:",
      {
        employeeId: "employee_1",
        triggerType: "conversation_run",
        errorCode: "runtime_execution_failed",
        errorMessage: "llm gateway unavailable",
      },
      expect.objectContaining({
        message: "llm gateway unavailable",
      })
    );
  });

  it("persists a failed chat run when the main chat persistence transaction fails", async () => {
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
      []
    );
    transactionFailuresRemaining = 1;

    const { executeAndPersistDigitalEmployeeChat } = await serviceModulePromise;
    const thrown = await executeAndPersistDigitalEmployeeChat({
      userId: "user_1",
      employeeId: "employee_1",
      message: "你好",
    }).catch((error) => error);

    expect(transaction).toHaveBeenCalledTimes(2);
    expect(thrown).toBeInstanceOf(DigitalEmployeeError);
    expect(thrown).toMatchObject({
      code: "runtime_execution_failed",
      message: "write failed",
    });
    expect(insertedValues[0]).toMatchObject({
      id: thrown.details?.runId,
      employeeId: "employee_1",
      errorCode: "runtime_execution_failed",
      errorMessage: "write failed",
      status: "failed",
    });
    expect(consoleError).toHaveBeenCalledWith(
      "[digital-employees] chat persistence failed for employee_1:",
      {
        employeeId: "employee_1",
        triggerType: "conversation_run",
        errorCode: "runtime_execution_failed",
        errorMessage: "write failed",
      },
      expect.objectContaining({
        message: "write failed",
      })
    );
  });

  it("records email tool requirements during chat task creation without triggering delivery", async () => {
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
      [],
      []
    );
    decideIntent.mockImplementationOnce(async () => ({
      intentType: "task_create_or_update",
      confidence: 0.98,
      requiresAdmin: true,
      requiresClarification: false,
      clarificationQuestion: null,
      needsTools: true,
      needsMemory: true,
      riskLevel: "medium",
    }));
    draftTaskDelegation.mockImplementationOnce(async () => ({
      operation: "create",
      taskType: "scheduled_insight_report",
      goal: "每天晚上给老板发团队洞察",
      schedule: "daily@21:00",
      targetAudience: ["boss"],
      deliveryChannel: "email",
      contentScope: ["org_summary"],
      toolRequirements: ["task.create", "email.send"],
      missingFields: [],
      readyToExecute: true,
    }));
    postActionReason.mockImplementationOnce(async () => ({
      truthStateRecommendation: {
        state: "已创建",
        reason: "系统已创建长期任务。",
      },
      memoryWriteRecommendation: {
        shouldWrite: true,
        memoryType: "observation",
        summary: "系统已创建长期任务。",
        rationale: "该结果会影响后续数字员工行为",
      },
    }));

    const { executeAndPersistDigitalEmployeeChat } = await serviceModulePromise;
    const result = await executeAndPersistDigitalEmployeeChat({
      userId: "user_1",
      employeeId: "employee_1",
      message: "每天晚上给老板发团队洞察",
    });
    const persistedAudits = insertedValues.find((value) => Array.isArray(value));

    expect(sendDigitalEmployeeEmail).not.toHaveBeenCalled();
    expect(persistedAudits).toContainEqual(
      expect.objectContaining({
        eventType: "tool_invoked",
        payload: expect.objectContaining({
          toolKey: "email.send",
          goal: "每天晚上给老板发团队洞察",
        }),
      })
    );
    expect(persistedAudits).toContainEqual(
      expect.objectContaining({
        eventType: "task_created",
        payload: expect.objectContaining({
          goal: "每天晚上给老板发团队洞察",
        }),
      })
    );
  });

  it("persists a failed manual task run and updates the task outcome when execution fails", async () => {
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
          nextRunAt: null,
          lastRunAt: null,
          lastRunStatus: null,
          createdBy: "user_1",
          updatedBy: "user_1",
          createdAt: new Date("2026-03-20T00:00:00.000Z"),
          updatedAt: new Date("2026-03-20T00:00:00.000Z"),
        },
      ]
    );
    transactionFailuresRemaining = 1;

    const { runDigitalEmployeeTaskNow } = await serviceModulePromise;
    const thrown = await runDigitalEmployeeTaskNow({
      userId: "user_1",
      employeeId: "employee_1",
      taskId: "task_1",
      now: new Date("2026-03-21T01:00:00.000Z"),
    }).catch((error) => error);

    expect(transaction).toHaveBeenCalledTimes(2);
    expect(thrown).toBeInstanceOf(DigitalEmployeeError);
    expect(thrown).toMatchObject({
      code: "task_execution_failed",
      message: "write failed",
    });
    expect(insertedValues[0]).toMatchObject({
      id: thrown.details?.runId,
      employeeId: "employee_1",
      errorCode: "task_execution_failed",
      errorMessage: "write failed",
      status: "failed",
      taskId: "task_1",
    });
    expect(insertedValues).toContainEqual(
      expect.objectContaining({
        messageType: "background_event",
        title: "长期任务执行失败",
        content: "write failed",
        badge: "后台结果",
      })
    );
    expect(insertedValues).toContainEqual(
      expect.objectContaining({
        type: "update",
        payload: expect.objectContaining({
          lastRunStatus: "failed",
          status: "active",
        }),
      })
    );
  });

  it("delivers manual email tasks before persisting the completed run", async () => {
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
          nextRunAt: null,
          lastRunAt: null,
          lastRunStatus: null,
          createdBy: "user_1",
          updatedBy: "user_1",
          createdAt: new Date("2026-03-20T00:00:00.000Z"),
          updatedAt: new Date("2026-03-20T00:00:00.000Z"),
        },
      ]
    );

    const { runDigitalEmployeeTaskNow } = await serviceModulePromise;
    const result = await runDigitalEmployeeTaskNow({
      userId: "user_1",
      employeeId: "employee_1",
      taskId: "task_1",
      now: new Date("2026-03-21T01:00:00.000Z"),
    });

    expect(sendDigitalEmployeeEmail).toHaveBeenCalledWith({
      employeeId: "employee_1",
      taskId: "task_1",
      goal: "每天晚上给老板发团队洞察",
      targetAudience: ["boss"],
      triggeredBy: "user_1",
      triggeredAt: new Date("2026-03-21T01:00:00.000Z"),
      executionSource: "manual",
    });
    expect(result).toMatchObject({
      taskId: "task_1",
      runId: expect.any(String),
      status: "active",
      lastRunStatus: "completed",
    });
    expect(insertedValues[0]).toMatchObject({
      id: result.runId,
      employeeId: "employee_1",
      taskId: "task_1",
      resultSummary: "长期任务已通过邮件发送",
      resultPayload: expect.objectContaining({
        executionSource: "manual",
        deliveryChannel: "email",
        deliveryId: "delivery_1",
      }),
    });
    expect(insertedValues).toContainEqual(
      expect.objectContaining({
        messageType: "background_event",
        title: "长期任务已执行",
        content: "长期任务已通过邮件发送",
        badge: "后台结果",
      })
    );
  });

  it("executes manual email tasks through the adapter tool executor path", async () => {
    const adapterToolExecutor = mock(async () => ({
      status: "completed" as const,
      summary: "邮件已发送",
      payload: {
        deliveryChannel: "email",
        deliveryId: "delivery_via_executor",
        deliveredAt: "2026-03-21T01:00:00.000Z",
      },
    }));

    resetDigitalEmployeeEmailDeliveryAdapter();
    resetDigitalEmployeeAdapterToolExecutors();
    registerDigitalEmployeeAdapterToolExecutor("email.send", adapterToolExecutor);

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
          id: "task_email_3",
          employeeId: "employee_1",
          status: "active",
          taskType: "scheduled_insight_report",
          goal: "每天给老板发送日报",
          scheduleType: "daily",
          scheduleConfig: { expression: "daily@09:00" },
          targetAudience: ["boss"],
          deliveryChannel: "email",
          contentScope: ["org_summary"],
          toolRequirements: ["email.send"],
          nextRunAt: new Date("2026-03-21T09:00:00.000Z"),
          lastRunAt: null,
          lastRunStatus: null,
          createdBy: "user_1",
          updatedBy: "user_1",
          createdAt: new Date("2026-03-20T00:00:00.000Z"),
          updatedAt: new Date("2026-03-20T00:00:00.000Z"),
        },
      ]
    );

    const { runDigitalEmployeeTaskNow } = await serviceModulePromise;
    const result = await runDigitalEmployeeTaskNow({
      userId: "user_1",
      employeeId: "employee_1",
      taskId: "task_email_3",
      now: new Date("2026-03-21T01:00:00.000Z"),
    });

    expect(result.lastRunStatus).toBe("completed");
    expect(adapterToolExecutor).toHaveBeenCalledWith({
      toolKey: "email.send",
      employeeId: "employee_1",
      taskId: "task_email_3",
      triggeredBy: "user_1",
      triggeredAt: new Date("2026-03-21T01:00:00.000Z"),
      payload: {
        goal: "每天给老板发送日报",
        targetAudience: ["boss"],
        executionSource: "manual",
      },
    });
  });

  it("persists a failed manual email task run when delivery fails", async () => {
    sendDigitalEmployeeEmail.mockImplementationOnce(async () => {
      throw new Error("mail adapter unavailable");
    });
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
          nextRunAt: null,
          lastRunAt: null,
          lastRunStatus: null,
          createdBy: "user_1",
          updatedBy: "user_1",
          createdAt: new Date("2026-03-20T00:00:00.000Z"),
          updatedAt: new Date("2026-03-20T00:00:00.000Z"),
        },
      ]
    );

    const { runDigitalEmployeeTaskNow } = await serviceModulePromise;
    const thrown = await runDigitalEmployeeTaskNow({
      userId: "user_1",
      employeeId: "employee_1",
      taskId: "task_1",
      now: new Date("2026-03-21T01:00:00.000Z"),
    }).catch((error) => error);

    expect(thrown).toBeInstanceOf(DigitalEmployeeError);
    expect(thrown).toMatchObject({
      code: "task_execution_failed",
      message: "mail adapter unavailable",
    });
    expect(insertedValues[0]).toMatchObject({
      id: thrown.details?.runId,
      employeeId: "employee_1",
      taskId: "task_1",
      errorCode: "task_execution_failed",
      errorMessage: "mail adapter unavailable",
      status: "failed",
    });
    expect(insertedValues).toContainEqual(
      expect.objectContaining({
        messageType: "background_event",
        title: "长期任务执行失败",
        content: "mail adapter unavailable",
        badge: "后台结果",
      })
    );
    expect(consoleError).toHaveBeenCalledWith(
      "[digital-employees] manual task execution failed for task_1:",
      {
        employeeId: "employee_1",
        taskId: "task_1",
        triggerType: "task_run",
        errorCode: "task_execution_failed",
        errorMessage: "mail adapter unavailable",
      },
      expect.objectContaining({
        message: "mail adapter unavailable",
      })
    );
  });

  it("persists a failed rename governance run when employee detail updates fail", async () => {
    selectResults.push(
      [{ orgId: "org_1", role: "owner" }],
      [
        {
          employeeId: "employee_1",
          employeeOrgId: "org_1",
          employeeName: "旧名字",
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
      ]
    );
    transactionFailuresRemaining = 1;

    const { updateDigitalEmployeeDetail } = await serviceModulePromise;
    const thrown = await updateDigitalEmployeeDetail({
      userId: "user_1",
      employeeId: "employee_1",
      name: "新名字",
    }).catch((error) => error);

    expect(transaction).toHaveBeenCalledTimes(2);
    expect(thrown).toBeInstanceOf(DigitalEmployeeError);
    expect(thrown).toMatchObject({
      code: "runtime_execution_failed",
      message: "write failed",
    });
    expect(insertedValues[0]).toMatchObject({
      id: thrown.details?.runId,
      employeeId: "employee_1",
      errorCode: "runtime_execution_failed",
      errorMessage: "write failed",
      status: "failed",
      resultSummary: "数字员工名称更新失败",
    });
  });

  it("persists a failed memory governance run when invalidation fails", async () => {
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
          id: "memory_1",
          employeeId: "employee_1",
          runId: "run_source_1",
          memoryType: "observation",
          summary: "系统已创建长期任务。",
          rationale: "会影响后续行为",
          sourceType: "runtime_recommendation",
          status: "active",
          invalidatedAt: null,
          invalidatedBy: null,
          createdBy: "user_1",
          createdAt: new Date("2026-03-20T00:00:00.000Z"),
        },
      ]
    );
    transactionFailuresRemaining = 1;

    const { invalidateDigitalEmployeeMemory } = await serviceModulePromise;
    const thrown = await invalidateDigitalEmployeeMemory({
      userId: "user_1",
      employeeId: "employee_1",
      memoryId: "memory_1",
    }).catch((error) => error);

    expect(transaction).toHaveBeenCalledTimes(2);
    expect(thrown).toBeInstanceOf(DigitalEmployeeError);
    expect(thrown).toMatchObject({
      code: "runtime_execution_failed",
      message: "write failed",
    });
    expect(insertedValues[0]).toMatchObject({
      id: thrown.details?.runId,
      employeeId: "employee_1",
      errorCode: "runtime_execution_failed",
      errorMessage: "write failed",
      status: "failed",
      resultSummary: "长期记忆失效失败",
    });
  });

  it("persists a failed memory governance run when reactivation fails", async () => {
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
          id: "memory_1",
          employeeId: "employee_1",
          runId: "run_source_1",
          memoryType: "observation",
          summary: "系统已创建长期任务。",
          rationale: "会影响后续行为",
          sourceType: "runtime_recommendation",
          status: "invalidated",
          invalidatedAt: new Date("2026-03-20T01:00:00.000Z"),
          invalidatedBy: "user_1",
          createdBy: "user_1",
          createdAt: new Date("2026-03-20T00:00:00.000Z"),
        },
      ]
    );
    transactionFailuresRemaining = 1;

    const { reactivateDigitalEmployeeMemory } = await serviceModulePromise;
    const thrown = await reactivateDigitalEmployeeMemory({
      userId: "user_1",
      employeeId: "employee_1",
      memoryId: "memory_1",
    }).catch((error) => error);

    expect(transaction).toHaveBeenCalledTimes(2);
    expect(thrown).toBeInstanceOf(DigitalEmployeeError);
    expect(thrown).toMatchObject({
      code: "runtime_execution_failed",
      message: "write failed",
    });
    expect(insertedValues[0]).toMatchObject({
      id: thrown.details?.runId,
      employeeId: "employee_1",
      errorCode: "runtime_execution_failed",
      errorMessage: "write failed",
      status: "failed",
      resultSummary: "长期记忆恢复失败",
    });
  });

  it("persists a failed task status governance run when task status updates fail", async () => {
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
          nextRunAt: null,
          lastRunAt: null,
          lastRunStatus: null,
          createdBy: "user_1",
          updatedBy: "user_1",
          createdAt: new Date("2026-03-20T00:00:00.000Z"),
          updatedAt: new Date("2026-03-20T00:00:00.000Z"),
        },
      ]
    );
    transactionFailuresRemaining = 1;

    const { updateDigitalEmployeeTaskStatus } = await serviceModulePromise;
    const thrown = await updateDigitalEmployeeTaskStatus({
      userId: "user_1",
      employeeId: "employee_1",
      taskId: "task_1",
      action: "pause",
    }).catch((error) => error);

    expect(transaction).toHaveBeenCalledTimes(2);
    expect(thrown).toBeInstanceOf(DigitalEmployeeError);
    expect(thrown).toMatchObject({
      code: "runtime_execution_failed",
      message: "write failed",
    });
    expect(insertedValues[0]).toMatchObject({
      id: thrown.details?.runId,
      employeeId: "employee_1",
      errorCode: "runtime_execution_failed",
      errorMessage: "write failed",
      status: "failed",
      resultSummary: "长期任务状态更新失败",
      taskId: "task_1",
    });
  });

  it("persists a failed task schedule governance run when task schedule updates fail", async () => {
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
          nextRunAt: null,
          lastRunAt: null,
          lastRunStatus: null,
          createdBy: "user_1",
          updatedBy: "user_1",
          createdAt: new Date("2026-03-20T00:00:00.000Z"),
          updatedAt: new Date("2026-03-20T00:00:00.000Z"),
        },
      ]
    );
    transactionFailuresRemaining = 1;

    const { updateDigitalEmployeeTaskSchedule } = await serviceModulePromise;
    const thrown = await updateDigitalEmployeeTaskSchedule({
      userId: "user_1",
      employeeId: "employee_1",
      taskId: "task_1",
      schedule: "daily@09:00",
    }).catch((error) => error);

    expect(transaction).toHaveBeenCalledTimes(2);
    expect(thrown).toBeInstanceOf(DigitalEmployeeError);
    expect(thrown).toMatchObject({
      code: "runtime_execution_failed",
      message: "write failed",
    });
    expect(insertedValues[0]).toMatchObject({
      id: thrown.details?.runId,
      employeeId: "employee_1",
      errorCode: "runtime_execution_failed",
      errorMessage: "write failed",
      status: "failed",
      resultSummary: "长期任务更新失败",
      taskId: "task_1",
    });
  });

  it("returns partial scheduler results when one due task fails and the next succeeds", async () => {
    selectResults.push([
      {
        taskId: "task_1",
        employeeId: "employee_1",
        status: "active",
        taskType: "scheduled_insight_report",
        goal: "每天晚上给老板发团队洞察",
        scheduleType: "daily",
        scheduleConfig: { expression: "daily@21:00" },
        nextRunAt: new Date("2026-03-20T21:00:00.000Z"),
        lastRunAt: null,
        createdAt: new Date("2026-03-20T00:00:00.000Z"),
        employeeStatus: "active",
      },
      {
        taskId: "task_2",
        employeeId: "employee_1",
        status: "active",
        taskType: "scheduled_insight_report",
        goal: "每天早上给老板发晨报",
        scheduleType: "daily",
        scheduleConfig: { expression: "daily@09:00" },
        nextRunAt: new Date("2026-03-21T09:00:00.000Z"),
        lastRunAt: null,
        createdAt: new Date("2026-03-20T00:00:00.000Z"),
        employeeStatus: "active",
      },
    ]);
    transactionFailureQueue.push(true, false, false);

    const { executeDueDigitalEmployeeTasks } = await serviceModulePromise;
    const results = await executeDueDigitalEmployeeTasks(
      new Date("2026-03-21T10:00:00.000Z")
    );

    expect(transaction).toHaveBeenCalledTimes(3);
    expect(results).toHaveLength(2);
    expect(results[0]).toMatchObject({
      taskId: "task_1",
      employeeId: "employee_1",
      executionStatus: "failed",
      status: "active",
    });
    expect(results[0]?.runId).toEqual(expect.any(String));
    expect(results[1]).toMatchObject({
      taskId: "task_2",
      employeeId: "employee_1",
      executionStatus: "completed",
      status: "active",
    });
    expect(results[1]?.runId).toEqual(expect.any(String));
    expect(consoleError).toHaveBeenCalledWith(
      "[digital-employees] scheduled task execution failed for task_1:",
      {
        employeeId: "employee_1",
        taskId: "task_1",
        triggerType: "task_run",
        errorCode: "task_execution_failed",
        errorMessage: "write failed",
      },
      expect.objectContaining({
        message: "write failed",
      })
    );
  });

  it("delivers scheduled email tasks before persisting completed scheduler runs", async () => {
    selectResults.push([
      {
        taskId: "task_1",
        employeeId: "employee_1",
        status: "active",
        taskType: "scheduled_insight_report",
        goal: "每天晚上给老板发团队洞察",
        targetAudience: ["boss"],
        deliveryChannel: "email",
        toolRequirements: ["email.send"],
        scheduleType: "daily",
        scheduleConfig: { expression: "daily@21:00" },
        nextRunAt: new Date("2026-03-20T21:00:00.000Z"),
        lastRunAt: null,
        createdAt: new Date("2026-03-20T00:00:00.000Z"),
        employeeStatus: "active",
      },
    ]);

    const { executeDueDigitalEmployeeTasks } = await serviceModulePromise;
    const results = await executeDueDigitalEmployeeTasks(
      new Date("2026-03-21T10:00:00.000Z")
    );

    expect(sendDigitalEmployeeEmail).toHaveBeenCalledWith({
      employeeId: "employee_1",
      taskId: "task_1",
      goal: "每天晚上给老板发团队洞察",
      targetAudience: ["boss"],
      triggeredBy: null,
      triggeredAt: new Date("2026-03-21T10:00:00.000Z"),
      executionSource: "scheduler",
    });
    expect(results).toEqual([
      expect.objectContaining({
        taskId: "task_1",
        employeeId: "employee_1",
        runId: expect.any(String),
        executionStatus: "completed",
      }),
    ]);
    expect(insertedValues[0]).toMatchObject({
      id: results[0]?.runId,
      employeeId: "employee_1",
      taskId: "task_1",
      resultSummary: "长期任务已通过邮件发送",
      resultPayload: expect.objectContaining({
        executionSource: "scheduler",
        deliveryChannel: "email",
        deliveryId: "delivery_1",
      }),
    });
  });

  it("returns a failed scheduler result when email delivery fails", async () => {
    sendDigitalEmployeeEmail.mockImplementationOnce(async () => {
      throw new Error("mail adapter unavailable");
    });
    selectResults.push([
      {
        taskId: "task_1",
        employeeId: "employee_1",
        status: "active",
        taskType: "scheduled_insight_report",
        goal: "每天晚上给老板发团队洞察",
        targetAudience: ["boss"],
        deliveryChannel: "email",
        toolRequirements: ["email.send"],
        scheduleType: "daily",
        scheduleConfig: { expression: "daily@21:00" },
        nextRunAt: new Date("2026-03-20T21:00:00.000Z"),
        lastRunAt: null,
        createdAt: new Date("2026-03-20T00:00:00.000Z"),
        employeeStatus: "active",
      },
    ]);

    const { executeDueDigitalEmployeeTasks } = await serviceModulePromise;
    const results = await executeDueDigitalEmployeeTasks(
      new Date("2026-03-21T10:00:00.000Z")
    );

    expect(results).toEqual([
      expect.objectContaining({
        taskId: "task_1",
        employeeId: "employee_1",
        runId: expect.any(String),
        executionStatus: "failed",
        status: "active",
      }),
    ]);
    expect(insertedValues[0]).toMatchObject({
      id: results[0]?.runId,
      employeeId: "employee_1",
      taskId: "task_1",
      errorCode: "task_execution_failed",
      errorMessage: "mail adapter unavailable",
      status: "failed",
    });
    expect(consoleError).toHaveBeenCalledWith(
      "[digital-employees] scheduled task execution failed for task_1:",
      {
        employeeId: "employee_1",
        taskId: "task_1",
        triggerType: "task_run",
        errorCode: "task_execution_failed",
        errorMessage: "mail adapter unavailable",
      },
      expect.objectContaining({
        message: "mail adapter unavailable",
      })
    );
  });

  it("returns a failed scheduler result with null runId when failure persistence also fails", async () => {
    selectResults.push([
      {
        taskId: "task_1",
        employeeId: "employee_1",
        status: "active",
        taskType: "scheduled_insight_report",
        goal: "每天晚上给老板发团队洞察",
        scheduleType: "daily",
        scheduleConfig: { expression: "daily@21:00" },
        nextRunAt: new Date("2026-03-20T21:00:00.000Z"),
        lastRunAt: null,
        createdAt: new Date("2026-03-20T00:00:00.000Z"),
        employeeStatus: "active",
      },
    ]);
    transactionFailureQueue.push(true, true);

    const { executeDueDigitalEmployeeTasks } = await serviceModulePromise;
    const results = await executeDueDigitalEmployeeTasks(
      new Date("2026-03-21T10:00:00.000Z")
    );

    expect(transaction).toHaveBeenCalledTimes(2);
    expect(results).toEqual([
      expect.objectContaining({
        taskId: "task_1",
        employeeId: "employee_1",
        executionStatus: "failed",
        runId: null,
        status: "active",
      }),
    ]);
    expect(consoleError).toHaveBeenCalledTimes(2);
    expect(consoleError.mock.calls[0]).toEqual([
      "[digital-employees] scheduled task execution failed for task_1:",
      {
        employeeId: "employee_1",
        taskId: "task_1",
        triggerType: "task_run",
        errorCode: "task_execution_failed",
        errorMessage: "write failed",
      },
      expect.objectContaining({
        message: "write failed",
      }),
    ]);
    expect(consoleError.mock.calls[1]).toEqual([
      "[digital-employees] failed to persist scheduler failure for task_1:",
      {
        employeeId: "employee_1",
        taskId: "task_1",
        runId: expect.any(String),
        triggerType: "task_run",
        errorCode: "task_execution_failed",
        errorMessage: "write failed",
      },
      expect.objectContaining({
        message: "write failed",
      }),
    ]);
  });
});
