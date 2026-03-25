import { describe, expect, it, mock } from "bun:test";
import { DigitalEmployeeError } from "@/lib/digital-employees/errors";
import {
  DIGITAL_EMPLOYEE_STATUSES,
  RUN_STATUSES,
  TASK_STATUSES,
  TRUTH_STATES,
  type DigitalEmployeeRun,
  type DigitalEmployeeTask,
} from "@/lib/digital-employees/types";
import { buildRuntimeDraft } from "@/lib/digital-employees/runtime/draft-builder";
import { executeRuntimeDraft } from "@/lib/digital-employees/runtime/executor";
import { routeDigitalEmployeeInput } from "@/lib/digital-employees/runtime/input-router";
import { enforceDigitalEmployeePolicy } from "@/lib/digital-employees/runtime/policy-guard";
import { renderTruthState } from "@/lib/digital-employees/runtime/truth-renderer";
import { createRunAuditEvent, createRunRecord } from "@/lib/digital-employees/runtime/run-recorder";
import { executeDigitalEmployeeRuntime } from "@/lib/digital-employees/service";

describe("digital employee vNext domain types", () => {
  it("exposes the expected status constants", () => {
    expect(DIGITAL_EMPLOYEE_STATUSES).toContain("active");
    expect(TASK_STATUSES).toContain("draft");
    expect(RUN_STATUSES).toContain("received");
    expect(TRUTH_STATES).toContain("已生成草稿");
  });

  it("allows a task to exist before any runs are created", () => {
    const task: DigitalEmployeeTask = {
      id: "task_1",
      employeeId: "employee_1",
      status: "draft",
      taskType: "scheduled_insight_report",
      goal: "每天晚上 12 点给老板发团队洞察报告",
      scheduleType: "daily",
      scheduleConfig: { hour: 0, minute: 0, timezone: "Asia/Shanghai" },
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
    };

    expect(task.lastRunAt).toBeNull();
    expect(task.nextRunAt).toBeNull();
  });

  it("allows a standalone conversation run without a task id", () => {
    const run: DigitalEmployeeRun = {
      id: "run_1",
      employeeId: "employee_1",
      taskId: null,
      triggerType: "conversation_run",
      status: "received",
      truthState: "已理解",
      intentType: "conversation",
      draftType: null,
      inputSummary: "你好",
      resultSummary: null,
      resultPayload: null,
      errorCode: null,
      errorMessage: null,
      triggeredBy: "user_1",
      startedAt: new Date("2026-03-20T00:00:00.000Z"),
      finishedAt: null,
      createdAt: new Date("2026-03-20T00:00:00.000Z"),
    };

    expect(run.taskId).toBeNull();
    expect(run.triggerType).toBe("conversation_run");
  });
});

describe("digital employee runtime foundation", () => {
  it("routes conversation input into a normalized runtime request", () => {
    const request = routeDigitalEmployeeInput({
      employeeId: "employee_1",
      actorUserId: "user_1",
      source: "chat",
      message: "每天晚上12点给老板发团队洞察报告",
    });

    expect(request.triggerType).toBe("conversation");
    expect(request.message.content).toContain("老板");
  });

  it("injects recent conversation summary into runtime context", async () => {
    let capturedInput: import("@/lib/digital-employees/os-types").KernelInput | null = null;

    await executeDigitalEmployeeRuntime({
      employee: {
        id: "employee_1",
        orgId: "org_1",
        name: "洞察助理",
        status: "active",
        createdBy: "user_1",
        createdAt: new Date("2026-03-20T00:00:00.000Z"),
        updatedAt: new Date("2026-03-20T00:00:00.000Z"),
      },
      persona: {
        id: "persona_1",
        employeeId: "employee_1",
        version: 1,
        identity: "销售管理助理",
        responsibilities: ["持续观察销售团队状态"],
        focusAreas: ["团队执行质量"],
        communicationStyle: { tone: "direct" },
        adminRules: { summary: "管理员可修改职责和任务" },
        memoryPreferences: { retain: ["组织观察"] },
        isCurrent: true,
        createdBy: "user_1",
        createdAt: new Date("2026-03-20T00:00:00.000Z"),
      },
      actor: {
        userId: "user_1",
        displayName: "管理员",
        relationshipToEmployee: "admin",
        permissions: ["persona_manage", "task_manage", "use"],
      },
      message: "把日报改到晚上9点",
      availableTools: [
        {
          name: "task.update",
          purpose: "更新长期任务",
          riskLevel: "medium",
          mode: "draft_then_execute",
          whenToUse: "当管理员要求调整长期任务时使用",
          doNotClaim: "在系统确认前不要声称任务已更新",
        },
      ],
      memorySummaries: ["老板更关注高风险团队和趋势。"],
      conversationSummary:
        "用户：昨天的日报太晚了\n系统：已生成长期任务草稿：回复“确认创建”继续。",
      kernelOverrides: {
        decideIntent: async (input) => {
          capturedInput = input;
          return {
            intentType: "conversation",
            confidence: 0.8,
            requiresAdmin: false,
            requiresClarification: false,
            clarificationQuestion: null,
            needsTools: false,
            needsMemory: true,
            riskLevel: "low",
            proposedAction: "answer_directly",
          };
        },
      },
    });

    expect(capturedInput?.runtime.conversationSummary).toBe(
      "用户：昨天的日报太晚了\n系统：已生成长期任务草稿：回复“确认创建”继续。"
    );
  });

  it("blocks admin-only actions for non-admin users", () => {
    const run = () =>
      enforceDigitalEmployeePolicy({
        intentType: "identity_update",
        requiresAdmin: true,
        relationshipToEmployee: "member",
      });

    expect(run).toThrow("Digital employee admin permission required");
    expect(run).toThrow(DigitalEmployeeError);
  });

  it("renders truth states from runtime execution outcomes", () => {
    expect(
      renderTruthState({
        executionStatus: "success",
        effectType: "state_changed",
      }).state
    ).toBe("已创建");

    expect(
      renderTruthState({
        executionStatus: "blocked",
        effectType: "no_effect",
      }).state
    ).toBe("未完成");
  });

  it("creates run and audit records for task-oriented actions", () => {
    const now = new Date("2026-03-20T12:34:56.000Z");
    const run = createRunRecord({
      employeeId: "employee_1",
      triggerType: "conversation_run",
      intentType: "task_create_or_update",
      triggeredBy: "user_1",
      inputSummary: "每天晚上12点给老板发团队洞察报告",
      now,
    });
    const audit = createRunAuditEvent({
      runId: run.id,
      employeeId: run.employeeId,
      eventType: "draft_generated",
      payload: { kind: "task_delegation" },
      createdBy: "user_1",
      createdAt: now,
    });

    expect(run.status).toBe("received");
    expect(run.startedAt).toEqual(now);
    expect(run.createdAt).toEqual(now);
    expect(audit.runId).toBe(run.id);
    expect(audit.eventType).toBe("draft_generated");
    expect(audit.createdAt).toEqual(now);
  });

  it("builds a task runtime draft only for task-oriented intents", () => {
    expect(
      buildRuntimeDraft({
        intent: {
          intentType: "conversation",
          confidence: 0.9,
          requiresAdmin: false,
          requiresClarification: false,
          clarificationQuestion: null,
          needsTools: false,
          needsMemory: false,
          riskLevel: "low",
        },
        draft: null,
      })
    ).toBeNull();

    expect(
      buildRuntimeDraft({
        intent: {
          intentType: "task_create_or_update",
          confidence: 0.95,
          requiresAdmin: true,
          requiresClarification: false,
          clarificationQuestion: null,
          needsTools: true,
          needsMemory: true,
          riskLevel: "medium",
        },
        draft: {
          operation: "create",
          taskType: "scheduled_insight_report",
          goal: "每天晚上12点给老板发团队洞察报告",
          schedule: "daily@00:00",
          targetAudience: ["boss"],
          deliveryChannel: "email",
          contentScope: ["org_summary"],
          toolRequirements: ["email.send"],
          missingFields: [],
          readyToExecute: true,
        },
      })?.kind
    ).toBe("task_delegation");
  });

  it("marks incomplete task drafts as blocked runtime executions", () => {
    const execution = executeRuntimeDraft({
      kind: "task_delegation",
      draft: {
        operation: "create",
        taskType: "scheduled_insight_report",
        goal: "给老板发团队洞察报告",
        schedule: "daily@00:00",
        targetAudience: [],
        deliveryChannel: "unknown",
        contentScope: ["org_summary"],
        toolRequirements: [],
        missingFields: ["targetAudience"],
        readyToExecute: false,
      },
    });

    expect(execution.status).toBe("blocked");
    expect(execution.effectType).toBe("draft_created");
    expect(execution.truthStateHint).toBe("未完成");
    expect(execution.resourceId).toBeNull();
    expect(execution.summary).toBe("长期任务草稿尚未满足执行条件");
  });

  it("marks incomplete identity drafts as blocked runtime executions", () => {
    const execution = executeRuntimeDraft({
      kind: "identity_update",
      draft: {
        patch: {
          identity: "销售管理助理",
        },
        missingFields: ["identity_scope"],
        readyToExecute: false,
      },
    });

    expect(execution.status).toBe("blocked");
    expect(execution.effectType).toBe("draft_created");
    expect(execution.truthStateHint).toBe("未完成");
    expect(execution.summary).toBe("数字员工设定草稿尚未满足执行条件");
  });

  it("executes the minimal admin task flow through the new runtime service", async () => {
    const now = new Date("2026-03-20T13:00:00.000Z");
    const decideIntentOverride = mock(async () => ({
      intentType: "task_create_or_update" as const,
      confidence: 0.99,
      requiresAdmin: true,
      requiresClarification: false,
      clarificationQuestion: null,
      needsTools: true,
      needsMemory: true,
      riskLevel: "medium" as const,
    }));
    const draftTaskDelegationOverride = mock(async () => ({
      operation: "create" as const,
      taskType: "scheduled_insight_report",
      goal: "每天晚上12点给老板发团队洞察报告",
      schedule: "daily@00:00",
      targetAudience: ["boss"],
      deliveryChannel: "email",
      contentScope: ["org_summary"],
      toolRequirements: ["task.create", "email.send"],
      missingFields: [],
      readyToExecute: true,
    }));
    const postActionReasonOverride = mock(async () => ({
      truthStateRecommendation: {
        state: "已创建" as const,
        reason: "系统已创建任务。",
      },
      memoryWriteRecommendation: {
        shouldWrite: true,
        memoryType: "observation" as const,
        summary: "系统已创建长期任务。",
        rationale: "该结果会影响后续数字员工行为",
      },
    }));

    const result = await executeDigitalEmployeeRuntime({
      employee: {
        id: "employee_1",
        orgId: "org_1",
        name: "洞察助理",
        status: "active",
        createdBy: "user_1",
        createdAt: new Date("2026-03-20T00:00:00.000Z"),
        updatedAt: new Date("2026-03-20T00:00:00.000Z"),
      },
      persona: {
        id: "persona_1",
        employeeId: "employee_1",
        version: 1,
        identity: "销售管理助理",
        responsibilities: ["持续观察销售团队状态"],
        focusAreas: ["团队执行质量"],
        communicationStyle: { tone: "direct" },
        adminRules: { summary: "管理员可修改身份与任务" },
        memoryPreferences: { retain: ["组织观察"] },
        isCurrent: true,
        createdBy: "user_1",
        createdAt: new Date("2026-03-20T00:00:00.000Z"),
      },
      actor: {
        userId: "user_1",
        displayName: "管理员",
        relationshipToEmployee: "admin",
        permissions: ["task_manage", "use"],
      },
      message: "每天晚上12点给老板发团队洞察报告",
      availableTools: [
        {
          name: "task.create",
          purpose: "创建长期任务",
          riskLevel: "medium",
          mode: "draft_then_execute",
          whenToUse: "当管理员要求创建长期任务时",
          doNotClaim: "在系统确认前不要声称任务已创建",
        },
        {
          name: "email.send",
          purpose: "发送邮件",
          riskLevel: "high",
          mode: "draft_then_execute",
          whenToUse: "需要向明确对象发送报告时",
          doNotClaim: "在系统确认前不要声称邮件已发送",
        },
      ],
      memorySummaries: ["老板更关注高风险团队和趋势。"],
      now,
      kernelOverrides: {
        decideIntent: decideIntentOverride,
        draftTaskDelegation: draftTaskDelegationOverride,
        postActionReason: postActionReasonOverride,
      },
    });

    expect(result.truthState.state).toBe("已创建");
    expect(result.run.intentType).toBe("task_create_or_update");
    expect(result.run.startedAt).toEqual(now);
    expect(result.run.finishedAt).toEqual(now);
    expect(result.taskDraft?.readyToExecute).toBe(true);
    expect(result.memoryWriteRecommendation?.shouldWrite).toBe(true);
    expect(result.memoryWriteRecommendation?.memoryType).toBe("observation");
    expect(result.auditTrail.length).toBeGreaterThan(0);
    expect(result.auditTrail.every((audit) => audit.createdAt.getTime() === now.getTime())).toBe(
      true
    );
      expect(
        result.auditTrail.some(
          (audit) =>
            audit.eventType === "tool_invoked" &&
            audit.payload?.toolKey === "task.create"
        )
      ).toBe(true);
    expect(
      result.auditTrail.some(
        (audit) =>
          audit.eventType === "tool_invoked" &&
          audit.payload?.toolKey === "email.send" &&
          audit.payload?.goal === "每天晚上12点给老板发团队洞察报告"
      )
    ).toBe(true);
    expect(decideIntentOverride).toHaveBeenCalledTimes(1);
    expect(draftTaskDelegationOverride).toHaveBeenCalledTimes(1);
    expect(postActionReasonOverride).toHaveBeenCalledTimes(1);
  });

  it("records only one task.update tool invocation for task update drafts", async () => {
    const now = new Date("2026-03-20T14:00:00.000Z");
    const decideIntentOverride = mock(async () => ({
      intentType: "task_create_or_update" as const,
      confidence: 0.99,
      requiresAdmin: true,
      requiresClarification: false,
      clarificationQuestion: null,
      needsTools: true,
      needsMemory: false,
      riskLevel: "medium" as const,
    }));
    const draftTaskDelegationOverride = mock(async () => ({
      operation: "update" as const,
      taskType: "scheduled_report",
      goal: "将发送至 ceo@example.com 的每日定时任务由晚上11点改为晚上10点执行",
      schedule: "daily@10:00",
      targetAudience: ["ceo@example.com"],
      deliveryChannel: "email",
      contentScope: [],
      toolRequirements: ["task.update"],
      missingFields: [],
      readyToExecute: true,
    }));
    const postActionReasonOverride = mock(async () => ({
      truthStateRecommendation: {
        state: "已创建" as const,
        reason: "系统已更新长期任务。",
      },
      memoryWriteRecommendation: null,
    }));

    const result = await executeDigitalEmployeeRuntime({
      employee: {
        id: "employee_1",
        orgId: "org_1",
        name: "洞察助理",
        status: "active",
        createdBy: "user_1",
        createdAt: new Date("2026-03-20T00:00:00.000Z"),
        updatedAt: new Date("2026-03-20T00:00:00.000Z"),
      },
      persona: {
        id: "persona_1",
        employeeId: "employee_1",
        version: 1,
        identity: "销售管理助理",
        responsibilities: ["持续观察销售团队状态"],
        focusAreas: ["团队执行质量"],
        communicationStyle: { tone: "direct" },
        adminRules: { summary: "管理员可修改身份与任务" },
        memoryPreferences: { retain: ["组织观察"] },
        isCurrent: true,
        createdBy: "user_1",
        createdAt: new Date("2026-03-20T00:00:00.000Z"),
      },
      actor: {
        userId: "user_1",
        displayName: "管理员",
        relationshipToEmployee: "admin",
        permissions: ["task_manage", "use"],
      },
      message: "把 ceo@example.com 那个每天晚上11点的任务改成10点",
      availableTools: [
        {
          name: "task.update",
          purpose: "更新已有长期任务",
          riskLevel: "medium",
          mode: "draft_then_execute",
          whenToUse: "当管理员要求调整已存在的长期任务时",
          doNotClaim: "在系统确认前不要声称任务已更新",
        },
      ],
      memorySummaries: [],
      now,
      kernelOverrides: {
        decideIntent: decideIntentOverride,
        draftTaskDelegation: draftTaskDelegationOverride,
        postActionReason: postActionReasonOverride,
      },
    });

      const taskUpdateToolAudits = result.auditTrail.filter(
        (audit) =>
          audit.eventType === "tool_invoked" && audit.payload?.toolKey === "task.update"
      );

      expect(result.taskDraft?.operation).toBe("update");
      expect(result.run.startedAt).toEqual(now);
      expect(result.run.finishedAt).toEqual(now);
      expect(result.auditTrail.every((audit) => audit.createdAt.getTime() === now.getTime())).toBe(
        true
      );
      expect(taskUpdateToolAudits).toHaveLength(1);
      expect(result.taskDraft?.schedule).toBe("daily@10:00");
    expect(decideIntentOverride).toHaveBeenCalledTimes(1);
    expect(draftTaskDelegationOverride).toHaveBeenCalledTimes(1);
    expect(postActionReasonOverride).toHaveBeenCalledTimes(1);
  });
});
