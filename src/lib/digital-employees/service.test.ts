import { describe, expect, it } from "bun:test";
import { DigitalEmployeeError } from "@/lib/digital-employees/errors";
import {
  coerceJsonRecord,
  coerceJsonStringArray,
  buildRunPersistencePatch,
  buildToolInvocationAuditEvent,
  hasToolInvocationAuditEvent,
  buildDigitalEmployeeMemoryRecord,
  buildPersonaUpdateRunArtifacts,
  buildFailedPersonaUpdateRunArtifacts,
  buildTaskScheduleUpdateRunArtifacts,
  buildTaskStatusUpdateRunArtifacts,
  buildDirectTaskCreationRunArtifacts,
  buildFailedDirectTaskCreationRunArtifacts,
  buildEmployeeRenameRunArtifacts,
  buildFailedEmployeeRenameRunArtifacts,
  buildFailedTaskScheduleUpdateRunArtifacts,
  buildFailedTaskStatusUpdateRunArtifacts,
  buildScheduledTaskRunArtifacts,
  buildFailedScheduledTaskRunArtifacts,
  buildFailedDigitalEmployeeChatRunArtifacts,
  buildTaskCreateInputFromDraft,
  buildTaskUpdatePatchFromDraft,
  normalizePersistableTaskScheduleExpression,
  buildDigitalEmployeeDirectoryItem,
  buildPersonaPatchFromDraft,
  findTaskUpdateCandidate,
  findSimilarTaskCandidate,
  normalizeTaskScheduleExpression,
  normalizeCreateDigitalEmployeeInput,
  resolveDigitalEmployeeMemoryLimit,
  resolveSuccessfulTaskExecutionOutcome,
  resolveNextTaskRunAt,
  resolveFailedTaskExecutionOutcome,
  resolveTaskStatusForAction,
  buildDigitalEmployeeAvailableTools,
  buildMemoryInvalidationRunArtifacts,
  buildFailedMemoryGovernanceRunArtifacts,
  resolvePersistableMemoryRecommendation,
  sortDigitalEmployeeChatMessagesChronologically,
} from "@/lib/digital-employees/service";

describe("digital employee service helpers", () => {
  it("coerces JSON string arrays from database rows", () => {
    expect(coerceJsonStringArray(["a", "b"])).toEqual(["a", "b"]);
    expect(coerceJsonStringArray('["a","b"]')).toEqual(["a", "b"]);
    expect(coerceJsonStringArray(null)).toEqual([]);
  });

  it("coerces JSON records from database rows", () => {
    expect(coerceJsonRecord({ tone: "direct" })).toEqual({ tone: "direct" });
    expect(coerceJsonRecord('{"tone":"direct"}')).toEqual({ tone: "direct" });
    expect(coerceJsonRecord(null)).toEqual({});
  });

  it("normalizes digital employee memory query limits", () => {
    expect(resolveDigitalEmployeeMemoryLimit()).toBe(50);
    expect(resolveDigitalEmployeeMemoryLimit(3)).toBe(3);
    expect(resolveDigitalEmployeeMemoryLimit(0)).toBe(1);
    expect(resolveDigitalEmployeeMemoryLimit(200)).toBe(100);
  });

  it("normalizes create input into employee + persona defaults", () => {
    const normalized = normalizeCreateDigitalEmployeeInput({
      name: "  销售洞察助理  ",
    });

    expect(normalized.name).toBe("销售洞察助理");
    expect(normalized.persona.identity).toBe("企业数字员工");
    expect(normalized.persona.responsibilities.length).toBeGreaterThan(0);
  });

  it("builds a directory item summary from employee and persona", () => {
    const item = buildDigitalEmployeeDirectoryItem({
      employee: {
        id: "employee_1",
        orgId: "org_1",
        name: "销售洞察助理",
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
        responsibilities: ["持续观察销售团队状态", "按需生成管理洞察"],
        focusAreas: ["团队执行质量"],
        communicationStyle: { tone: "direct" },
        adminRules: { summary: "管理员可调整职责与任务" },
        memoryPreferences: { retain: ["组织观察"] },
        isCurrent: true,
        createdBy: "user_1",
        createdAt: new Date("2026-03-20T00:00:00.000Z"),
      },
      isAdmin: true,
    });

    expect(item.identity).toBe("销售管理助理");
    expect(item.responsibilitySummary).toContain("持续观察销售团队状态");
    expect(item.isAdmin).toBe(true);
  });

  it("builds available tools from the platform registry", () => {
    expect(
      buildDigitalEmployeeAvailableTools([
        "task.create",
        "email.send",
        "unknown.tool",
      ])
    ).toEqual([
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
    ]);
  });

  it("sorts same-turn chat messages as user, assistant, then system results", () => {
    const timestamp = "2026-03-24T10:00:00.000Z";

    expect(
      sortDigitalEmployeeChatMessagesChronologically([
        {
          id: "result_1",
          timestamp,
          type: "task_result",
          title: "本次处理结果",
          content: "当前请求无需执行结构化动作",
        },
        {
          id: "assistant_1",
          timestamp,
          type: "assistant",
          title: "我已理解你的请求",
          content: "你好！有什么我可以帮到你的吗？",
        },
        {
          id: "user_1",
          timestamp,
          type: "user",
          content: "你好",
        },
      ]).map((message) => message.type)
    ).toEqual(["user", "assistant", "task_result"]);
  });

  it("builds a persistable digital employee memory record from a recommendation", () => {
    const memory = buildDigitalEmployeeMemoryRecord({
      employeeId: "employee_1",
      runId: "run_1",
      userId: "user_1",
      recommendation: {
        shouldWrite: true,
        memoryType: "observation",
        summary: "系统已创建长期任务。",
        rationale: "该结果会影响后续数字员工行为",
      },
    });

    expect(memory).toMatchObject({
      employeeId: "employee_1",
      runId: "run_1",
      memoryType: "observation",
      summary: "系统已创建长期任务。",
      rationale: "该结果会影响后续数字员工行为",
      sourceType: "runtime_recommendation",
      status: "active",
      invalidatedAt: null,
      invalidatedBy: null,
      createdBy: "user_1",
    });
  });

  it("skips memory persistence when the recommendation does not require writing", () => {
    const memory = buildDigitalEmployeeMemoryRecord({
      employeeId: "employee_1",
      runId: "run_1",
      userId: "user_1",
      recommendation: {
        shouldWrite: false,
        memoryType: null,
        summary: null,
        rationale: null,
      },
    });

    expect(memory).toBeNull();
  });

  it("suppresses stale memory recommendations when the final execution is not successful", () => {
    const recommendation = resolvePersistableMemoryRecommendation({
      recommendation: {
        shouldWrite: true,
        memoryType: "observation",
        summary: "系统已更新长期任务。",
        rationale: "该结果会影响后续数字员工行为",
      },
      executionResult: {
        status: "blocked",
        effectType: "no_effect",
      },
    });

    expect(recommendation).toEqual({
      shouldWrite: false,
      memoryType: null,
      summary: null,
      rationale: null,
    });
  });

  it("builds invalidation run artifacts for a governed memory", () => {
    const now = new Date("2026-03-20T07:00:00.000Z");
    const artifacts = buildMemoryInvalidationRunArtifacts({
      employeeId: "employee_1",
      memoryId: "memory_1",
      summary: "系统已创建长期任务。",
      sourceType: "manual_governance",
      userId: "user_1",
      now,
    });

    expect(artifacts.run.resultSummary).toBe("长期记忆已标记失效");
    expect(artifacts.run.startedAt).toEqual(now);
    expect(artifacts.run.finishedAt).toEqual(now);
    expect(artifacts.run.resultPayload).toEqual({
      memoryId: "memory_1",
      status: "invalidated",
      summary: "系统已创建长期任务。",
    });
    expect(artifacts.audits.map((audit) => audit.eventType)).toEqual([
      "memory_invalidated",
      "truth_rendered",
    ]);
    expect(artifacts.audits[0]?.payload).toMatchObject({
      sourceType: "manual_governance",
    });
    expect(artifacts.audits.every((audit) => audit.createdAt.getTime() === now.getTime())).toBe(
      true
    );
  });

  it("builds failed run artifacts for memory invalidation governance", () => {
    const now = new Date("2026-03-20T07:30:00.000Z");
    const artifacts = buildFailedMemoryGovernanceRunArtifacts({
      employeeId: "employee_1",
      memoryId: "memory_1",
      summary: "系统已创建长期任务。",
      userId: "user_1",
      errorMessage: "database unavailable",
      action: "memory_invalidation",
      now,
    });

    expect(artifacts.run.status).toBe("failed");
    expect(artifacts.run.truthState).toBe("未完成");
    expect(artifacts.run.resultSummary).toBe("长期记忆失效失败");
    expect(artifacts.run.errorCode).toBe("runtime_execution_failed");
    expect(artifacts.audits.map((audit) => audit.eventType)).toEqual([
      "execution_failed",
      "truth_rendered",
    ]);
  });

  it("builds failed run artifacts for memory reactivation governance", () => {
    const now = new Date("2026-03-20T07:45:00.000Z");
    const artifacts = buildFailedMemoryGovernanceRunArtifacts({
      employeeId: "employee_1",
      memoryId: "memory_1",
      summary: "系统已创建长期任务。",
      userId: "user_1",
      errorMessage: "database unavailable",
      action: "memory_reactivation",
      now,
    });

    expect(artifacts.run.status).toBe("failed");
    expect(artifacts.run.truthState).toBe("未完成");
    expect(artifacts.run.resultSummary).toBe("长期记忆恢复失败");
    expect(artifacts.run.errorCode).toBe("runtime_execution_failed");
    expect(artifacts.audits.map((audit) => audit.eventType)).toEqual([
      "execution_failed",
      "truth_rendered",
    ]);
  });

  it("builds a persona patch from an identity draft", () => {
    const patch = buildPersonaPatchFromDraft({
      patch: {
        identity: "组织运营观察员",
        focusAreas: ["组织趋势"],
      },
      missingFields: [],
      readyToExecute: true,
    });

    expect(patch.identity).toBe("组织运营观察员");
    expect(patch.focusAreas).toEqual(["组织趋势"]);
  });

  it("builds task create input from a task delegation draft", () => {
    const taskInput = buildTaskCreateInputFromDraft({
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
    });

    expect(taskInput.scheduleType).toBe("daily");
    expect(taskInput.scheduleConfig).toEqual({
      expression: "daily@00:00",
    });
    expect(taskInput.deliveryChannel).toBe("email");
  });

  it("normalizes cron-like draft schedules into persistable task fields", () => {
    expect(normalizePersistableTaskScheduleExpression("0 22 * * *")).toEqual({
      scheduleType: "daily",
      scheduleConfig: {
        expression: "daily@22:00",
      },
    });
  });

  it("builds a task update patch from a task delegation draft", () => {
    const taskPatch = buildTaskUpdatePatchFromDraft({
      operation: "update",
      taskType: "scheduled_insight_report",
      goal: "把那个每天12点的任务改成11点",
      schedule: "daily@11:00",
      targetAudience: [],
      deliveryChannel: "unknown",
      contentScope: ["org_summary"],
      toolRequirements: [],
      missingFields: [],
      readyToExecute: true,
    });

    expect(taskPatch.goal).toBe("把那个每天12点的任务改成11点");
    expect(taskPatch.scheduleType).toBe("daily");
    expect(taskPatch.scheduleConfig).toEqual({
      expression: "daily@11:00",
    });
  });

  it("builds a task update patch from a cron-like schedule draft", () => {
    const taskPatch = buildTaskUpdatePatchFromDraft({
      operation: "update",
      taskType: "scheduled_insight_report",
      goal: "将每天晚上11点发送给老板的任务改成每天晚上10点执行",
      schedule: "0 22 * * *",
      targetAudience: ["ceo@example.com"],
      deliveryChannel: "email",
      contentScope: ["org_summary"],
      toolRequirements: ["task.update"],
      missingFields: [],
      readyToExecute: true,
    });

    expect(taskPatch.scheduleType).toBe("daily");
    expect(taskPatch.scheduleConfig).toEqual({
      expression: "daily@22:00",
    });
  });

  it("normalizes editable task schedule expressions", () => {
    expect(normalizeTaskScheduleExpression("  daily@11:00 ")).toEqual({
      scheduleType: "daily",
      scheduleConfig: {
        expression: "daily@11:00",
      },
    });
  });

  it("rejects invalid editable task schedule expressions", () => {
    expect(() => normalizeTaskScheduleExpression("tomorrow at noon")).toThrow(
      "Invalid task schedule expression"
    );
  });

  it("builds a completed run persistence patch from runtime results", () => {
    const finishedAt = new Date("2026-03-20T08:00:00.000Z");
    const patch = buildRunPersistencePatch({
      draftType: "task_delegation",
      executionResult: {
        status: "success",
        effectType: "state_changed",
        truthStateHint: "已创建",
        resourceId: "task_1",
        summary: "长期任务已创建",
        payload: {
          taskType: "scheduled_insight_report",
        },
      },
      truthState: {
        state: "已创建",
        reason: "系统已创建任务。",
      },
      taskId: "task_1",
      finishedAt,
    });

    expect(patch.status).toBe("completed");
    expect(patch.truthState).toBe("已创建");
    expect(patch.taskId).toBe("task_1");
    expect(patch.draftType).toBe("task_delegation");
    expect(patch.finishedAt).toEqual(finishedAt);
  });

  it("maps blocked runtime execution into a draft-ready persisted run", () => {
    const finishedAt = new Date("2026-03-20T09:00:00.000Z");
    const patch = buildRunPersistencePatch({
      draftType: "task_delegation",
      executionResult: {
        status: "blocked",
        effectType: "no_effect",
        truthStateHint: "未完成",
        resourceId: null,
        summary: "已存在相似长期任务，暂未重复创建。",
        payload: {
          conflictType: "similar_task",
        },
      },
      truthState: {
        state: "未完成",
        reason: "已存在相似长期任务，暂未重复创建。",
      },
      taskId: null,
      finishedAt,
    });

    expect(patch.status).toBe("draft_ready");
    expect(patch.truthState).toBe("未完成");
    expect(patch.errorCode).toBeNull();
    expect(patch.errorMessage).toBeNull();
    expect(patch.finishedAt).toEqual(finishedAt);
  });

  it("maps failed runtime execution into a failed persisted run", () => {
    const finishedAt = new Date("2026-03-20T10:00:00.000Z");
    const patch = buildRunPersistencePatch({
      draftType: "task_delegation",
      executionResult: {
        status: "failed",
        effectType: "no_effect",
        truthStateHint: "未完成",
        resourceId: null,
        summary: "mail adapter unavailable",
        payload: null,
      },
      truthState: {
        state: "未完成",
        reason: "任务执行失败。",
      },
      taskId: "task_1",
      finishedAt,
    });

    expect(patch.taskId).toBe("task_1");
    expect(patch.status).toBe("failed");
    expect(patch.truthState).toBe("未完成");
    expect(patch.errorCode).toBe("runtime_execution_failed");
    expect(patch.errorMessage).toBe("mail adapter unavailable");
    expect(patch.finishedAt).toEqual(finishedAt);
  });

  it("builds run and audit artifacts for task schedule edits from the task page", () => {
    const now = new Date("2026-03-20T11:00:00.000Z");
    const artifacts = buildTaskScheduleUpdateRunArtifacts({
      employeeId: "employee_1",
      taskId: "task_1",
      goal: "每天晚上12点给老板发团队洞察报告",
      schedule: "daily@09:00",
      userId: "user_1",
      now,
    });

    expect(artifacts.run.taskId).toBe("task_1");
    expect(artifacts.run.triggerType).toBe("event_run");
    expect(artifacts.run.startedAt).toEqual(now);
    expect(artifacts.run.finishedAt).toEqual(now);
    expect(artifacts.run.truthState).toBe("已创建");
    expect(artifacts.run.resultSummary).toBe("长期任务已更新");
    expect(artifacts.memory?.createdAt).toEqual(now);
    expect(artifacts.audits.every((audit) => audit.createdAt.getTime() === now.getTime())).toBe(
      true
    );
    expect(artifacts.audits.some((audit) => audit.eventType === "task_updated")).toBe(
      true
    );
    expect(artifacts.audits.some((audit) => audit.eventType === "tool_invoked")).toBe(
      true
    );
    expect(artifacts.memory?.summary).toBe("系统已更新长期任务。");
    expect(artifacts.audits.some((audit) => audit.eventType === "truth_rendered")).toBe(
      true
    );
  });

  it("builds run and audit artifacts for task status edits from the task page", () => {
    const now = new Date("2026-03-20T11:30:00.000Z");
    const artifacts = buildTaskStatusUpdateRunArtifacts({
      employeeId: "employee_1",
      taskId: "task_1",
      goal: "每天晚上12点给老板发团队洞察报告",
      action: "pause",
      nextStatus: "paused",
      userId: "user_1",
      now,
    });

    expect(artifacts.run.taskId).toBe("task_1");
    expect(artifacts.run.status).toBe("completed");
    expect(artifacts.run.truthState).toBe("已创建");
    expect(artifacts.run.resultSummary).toBe("长期任务已暂停");
    expect(artifacts.memory?.summary).toBe("系统已暂停长期任务。");
    expect(artifacts.audits.some((audit) => audit.eventType === "task_status_updated")).toBe(
      true
    );
    expect(artifacts.audits.some((audit) => audit.eventType === "memory_written")).toBe(
      true
    );
  });

  it("builds run and audit artifacts for direct task creation", () => {
    const now = new Date("2026-03-20T11:20:00.000Z");
    const artifacts = buildDirectTaskCreationRunArtifacts({
      employeeId: "employee_1",
      taskId: "task_1",
      goal: "每天晚上12点给老板发团队洞察报告",
      userId: "user_1",
      schedule: "daily@00:00",
      targetAudience: ["boss"],
      deliveryChannel: "email",
      now,
    });

    expect(artifacts.run.taskId).toBe("task_1");
    expect(artifacts.run.status).toBe("completed");
    expect(artifacts.run.truthState).toBe("已创建");
    expect(artifacts.run.resultSummary).toBe("长期任务已创建");
    expect(artifacts.memory?.summary).toBe("系统已创建长期任务。");
    expect(artifacts.audits.map((audit) => audit.eventType)).toEqual([
      "tool_invoked",
      "task_created",
      "truth_rendered",
      "memory_written",
    ]);
  });

  it("builds failed run and audit artifacts for direct task creation", () => {
    const now = new Date("2026-03-20T11:25:00.000Z");
    const artifacts = buildFailedDirectTaskCreationRunArtifacts({
      employeeId: "employee_1",
      taskId: "task_1",
      goal: "每天晚上12点给老板发团队洞察报告",
      userId: "user_1",
      errorMessage: "database unavailable",
      now,
    });

    expect(artifacts.run.taskId).toBe("task_1");
    expect(artifacts.run.status).toBe("failed");
    expect(artifacts.run.truthState).toBe("未完成");
    expect(artifacts.run.resultSummary).toBe("长期任务创建失败");
    expect(artifacts.run.errorCode).toBe("runtime_execution_failed");
    expect(artifacts.audits.map((audit) => audit.eventType)).toEqual([
      "tool_invoked",
      "execution_failed",
      "truth_rendered",
    ]);
  });

  it("builds failed chat run artifacts when runtime execution fails", () => {
    const now = new Date("2026-03-20T12:00:00.000Z");
    const artifacts = buildFailedDigitalEmployeeChatRunArtifacts({
      employeeId: "employee_1",
      userId: "user_1",
      message: "每天晚上12点给老板发团队洞察报告",
      errorMessage: "llm gateway unavailable",
      now,
    });

    expect(artifacts.run.triggerType).toBe("conversation_run");
    expect(artifacts.run.status).toBe("failed");
    expect(artifacts.run.truthState).toBe("未完成");
    expect(artifacts.run.errorCode).toBe("runtime_execution_failed");
    expect(artifacts.run.errorMessage).toBe("llm gateway unavailable");
    expect(artifacts.run.startedAt).toEqual(now);
    expect(artifacts.run.finishedAt).toEqual(now);
    expect(artifacts.audits.every((audit) => audit.createdAt.getTime() === now.getTime())).toBe(
      true
    );
    expect(artifacts.audits.some((audit) => audit.eventType === "execution_failed")).toBe(
      true
    );
    expect(artifacts.audits.some((audit) => audit.eventType === "truth_rendered")).toBe(
      true
    );
  });

  it("builds run and audit artifacts for persona edits from the detail page", () => {
    const now = new Date("2026-03-20T12:00:00.000Z");
    const artifacts = buildPersonaUpdateRunArtifacts({
      employeeId: "employee_1",
      userId: "user_1",
      patch: {
        identity: "组织运营观察员",
        focusAreas: ["组织趋势"],
      },
      now,
    });

    expect(artifacts.run.triggerType).toBe("event_run");
    expect(artifacts.run.intentType).toBe("identity_update");
    expect(artifacts.run.startedAt).toEqual(now);
    expect(artifacts.run.finishedAt).toEqual(now);
    expect(artifacts.run.truthState).toBe("已创建");
    expect(artifacts.run.resultSummary).toBe("数字员工设定已更新");
    expect(artifacts.memory?.createdAt).toEqual(now);
    expect(artifacts.audits.every((audit) => audit.createdAt.getTime() === now.getTime())).toBe(
      true
    );
    expect(artifacts.audits.some((audit) => audit.eventType === "persona_updated")).toBe(
      true
    );
    expect(artifacts.audits.some((audit) => audit.eventType === "tool_invoked")).toBe(
      true
    );
    expect(artifacts.memory?.summary).toBe("系统已更新数字员工设定。");
    expect(artifacts.audits.some((audit) => audit.eventType === "truth_rendered")).toBe(
      true
    );
  });

  it("builds run and audit artifacts for direct digital employee renames", () => {
    const now = new Date("2026-03-20T12:10:00.000Z");
    const artifacts = buildEmployeeRenameRunArtifacts({
      employeeId: "employee_1",
      previousName: "销售洞察助理",
      nextName: "组织观察助手",
      userId: "user_1",
      now,
    });

    expect(artifacts.run.status).toBe("completed");
    expect(artifacts.run.truthState).toBe("已创建");
    expect(artifacts.run.resultSummary).toBe("数字员工名称已更新");
    expect(artifacts.audits.map((audit) => audit.eventType)).toEqual([
      "employee_renamed",
      "truth_rendered",
      "memory_written",
    ]);
  });

  it("builds failed run and audit artifacts for direct digital employee renames", () => {
    const now = new Date("2026-03-20T12:15:00.000Z");
    const artifacts = buildFailedEmployeeRenameRunArtifacts({
      employeeId: "employee_1",
      previousName: "销售洞察助理",
      nextName: "组织观察助手",
      userId: "user_1",
      errorMessage: "database unavailable",
      now,
    });

    expect(artifacts.run.status).toBe("failed");
    expect(artifacts.run.truthState).toBe("未完成");
    expect(artifacts.run.resultSummary).toBe("数字员工名称更新失败");
    expect(artifacts.run.errorCode).toBe("runtime_execution_failed");
    expect(artifacts.audits.map((audit) => audit.eventType)).toEqual([
      "execution_failed",
      "truth_rendered",
    ]);
  });

  it("builds failed run artifacts for persona edits from the detail page", () => {
    const now = new Date("2026-03-20T12:30:00.000Z");
    const artifacts = buildFailedPersonaUpdateRunArtifacts({
      employeeId: "employee_1",
      userId: "user_1",
      patch: {
        identity: "组织运营观察员",
      },
      errorMessage: "database unavailable",
      now,
    });

    expect(artifacts.run.status).toBe("failed");
    expect(artifacts.run.truthState).toBe("未完成");
    expect(artifacts.run.draftType).toBe("identity_update");
    expect(artifacts.run.errorCode).toBe("runtime_execution_failed");
    expect(artifacts.run.errorMessage).toBe("database unavailable");
    expect(artifacts.run.finishedAt).toEqual(now);
    expect(artifacts.audits.map((audit) => audit.eventType)).toEqual([
      "tool_invoked",
      "execution_failed",
      "truth_rendered",
    ]);
  });

  it("builds failed run artifacts for task schedule edits from the task page", () => {
    const now = new Date("2026-03-20T12:45:00.000Z");
    const artifacts = buildFailedTaskScheduleUpdateRunArtifacts({
      employeeId: "employee_1",
      taskId: "task_1",
      goal: "每天晚上12点给老板发团队洞察报告",
      schedule: "daily@09:00",
      userId: "user_1",
      errorMessage: "database unavailable",
      now,
    });

    expect(artifacts.run.status).toBe("failed");
    expect(artifacts.run.truthState).toBe("未完成");
    expect(artifacts.run.taskId).toBe("task_1");
    expect(artifacts.run.draftType).toBe("task_delegation");
    expect(artifacts.run.errorCode).toBe("runtime_execution_failed");
    expect(artifacts.run.errorMessage).toBe("database unavailable");
    expect(artifacts.run.finishedAt).toEqual(now);
    expect(artifacts.audits.map((audit) => audit.eventType)).toEqual([
      "tool_invoked",
      "execution_failed",
      "truth_rendered",
    ]);
  });

  it("builds failed run artifacts for task status edits from the task page", () => {
    const now = new Date("2026-03-20T12:50:00.000Z");
    const artifacts = buildFailedTaskStatusUpdateRunArtifacts({
      employeeId: "employee_1",
      taskId: "task_1",
      goal: "每天晚上12点给老板发团队洞察报告",
      action: "archive",
      userId: "user_1",
      errorMessage: "database unavailable",
      now,
    });

    expect(artifacts.run.status).toBe("failed");
    expect(artifacts.run.truthState).toBe("未完成");
    expect(artifacts.run.taskId).toBe("task_1");
    expect(artifacts.run.resultSummary).toBe("长期任务状态更新失败");
    expect(artifacts.run.errorCode).toBe("runtime_execution_failed");
    expect(artifacts.audits.map((audit) => audit.eventType)).toEqual([
      "tool_invoked",
      "execution_failed",
      "truth_rendered",
    ]);
  });

  it("resolves the next run time for daily tasks", () => {
    const nextRunAt = resolveNextTaskRunAt(
      {
        status: "active",
        scheduleType: "daily",
        scheduleConfig: { expression: "daily@09:00" },
        createdAt: new Date("2026-03-20T00:00:00.000Z"),
        lastRunAt: null,
      },
      new Date("2026-03-20T10:00:00.000Z")
    );

    expect(nextRunAt?.toISOString()).toBe("2026-03-21T09:00:00.000Z");
  });

  it("resolves the next run time for weekly tasks using the original weekday", () => {
    const nextRunAt = resolveNextTaskRunAt(
      {
        status: "active",
        scheduleType: "weekly",
        scheduleConfig: { expression: "weekly@09:00" },
        createdAt: new Date("2026-03-18T00:00:00.000Z"),
        lastRunAt: null,
      },
      new Date("2026-03-20T10:00:00.000Z")
    );

    expect(nextRunAt?.toISOString()).toBe("2026-03-25T09:00:00.000Z");
  });

  it("builds run and audit artifacts for scheduled task execution", () => {
    const triggeredAt = new Date("2026-03-20T09:00:00.000Z");
    const artifacts = buildScheduledTaskRunArtifacts({
      employeeId: "employee_1",
      taskId: "task_1",
      goal: "每天 9 点给老板发送团队洞察",
      triggeredAt,
    });

    expect(artifacts.run.triggerType).toBe("task_run");
    expect(artifacts.run.startedAt).toEqual(triggeredAt);
    expect(artifacts.run.finishedAt).toEqual(triggeredAt);
    expect(artifacts.run.truthState).toBe("已执行");
    expect(artifacts.run.resultSummary).toBe("长期任务已按调度执行");
    expect(artifacts.memory?.summary).toBe("系统已按调度执行长期任务。");
    expect(artifacts.memory?.createdAt).toEqual(triggeredAt);
    expect(artifacts.audits.some((audit) => audit.eventType === "task_executed")).toBe(
      true
    );
    expect(artifacts.audits.some((audit) => audit.eventType === "tool_invoked")).toBe(
      true
    );
    expect(artifacts.audits.some((audit) => audit.eventType === "truth_rendered")).toBe(
      true
    );
    expect(
      artifacts.audits.every((audit) => audit.createdAt.getTime() === triggeredAt.getTime())
    ).toBe(true);
  });

  it("builds run and audit artifacts for manual task execution", () => {
    const triggeredAt = new Date("2026-03-20T09:00:00.000Z");
    const artifacts = buildScheduledTaskRunArtifacts({
      employeeId: "employee_1",
      taskId: "task_1",
      goal: "每天 9 点给老板发送团队洞察",
      triggeredAt,
      triggeredBy: "user_1",
      inputSummary: "手动执行任务：每天 9 点给老板发送团队洞察",
      resultSummary: "长期任务已手动执行",
      truthReason: "系统已手动执行长期任务。",
      executionSource: "manual",
    });

    expect(artifacts.run.triggeredBy).toBe("user_1");
    expect(artifacts.run.resultSummary).toBe("长期任务已手动执行");
    expect(artifacts.memory?.summary).toBe("系统已手动执行长期任务。");
    expect(artifacts.memory?.createdAt).toEqual(triggeredAt);
    expect(
      artifacts.audits.every((audit) => audit.createdAt.getTime() === triggeredAt.getTime())
    ).toBe(true);
    expect(
      artifacts.audits.find((audit) => audit.eventType === "task_executed")?.payload
    ).toMatchObject({
      executionSource: "manual",
    });
  });

  it("builds run and audit artifacts for failed task execution", () => {
    const triggeredAt = new Date("2026-03-20T09:00:00.000Z");
    const artifacts = buildFailedScheduledTaskRunArtifacts({
      employeeId: "employee_1",
      taskId: "task_1",
      goal: "每天 9 点给老板发送团队洞察",
      triggeredAt,
      errorMessage: "mail adapter unavailable",
      executionSource: "scheduler",
    });

    expect(artifacts.run.triggerType).toBe("task_run");
    expect(artifacts.run.startedAt).toEqual(triggeredAt);
    expect(artifacts.run.finishedAt).toEqual(triggeredAt);
    expect(artifacts.run.status).toBe("failed");
    expect(artifacts.run.truthState).toBe("未完成");
    expect(artifacts.run.errorCode).toBe("task_execution_failed");
    expect(artifacts.run.errorMessage).toBe("mail adapter unavailable");
    expect(artifacts.audits.map((audit) => audit.eventType)).toEqual([
      "tool_invoked",
      "execution_failed",
      "truth_rendered",
    ]);
    expect(
      artifacts.audits.every((audit) => audit.createdAt.getTime() === triggeredAt.getTime())
    ).toBe(true);
  });

  it("builds a tool invocation audit event", () => {
    const audit = buildToolInvocationAuditEvent({
      runId: "run_1",
      employeeId: "employee_1",
      toolKey: "task.create",
      goal: "每天晚上12点给老板发团队洞察报告",
      createdBy: "user_1",
    });

    expect(audit.eventType).toBe("tool_invoked");
    expect(audit.payload).toEqual({
      toolKey: "task.create",
      goal: "每天晚上12点给老板发团队洞察报告",
    });
  });

  it("detects an existing tool invocation audit event with the same tool key and goal", () => {
    const audits = [
      buildToolInvocationAuditEvent({
        runId: "run_1",
        employeeId: "employee_1",
        toolKey: "task.update",
        goal: "将发送至 ceo@example.com 的每日定时任务由晚上11点改为晚上10点执行",
        createdBy: "user_1",
      }),
    ];

    expect(
      hasToolInvocationAuditEvent(audits, {
        toolKey: "task.update",
        goal: "将发送至 ceo@example.com 的每日定时任务由晚上11点改为晚上10点执行",
      })
    ).toBe(true);
    expect(
      hasToolInvocationAuditEvent(audits, {
        toolKey: "email.send",
        goal: "将发送至 ceo@example.com 的每日定时任务由晚上11点改为晚上10点执行",
      })
    ).toBe(false);
  });

  it("maps task actions into the next task lifecycle state", () => {
    expect(resolveTaskStatusForAction("active", "pause")).toBe("paused");
    expect(resolveTaskStatusForAction("paused", "resume")).toBe("active");
    expect(resolveTaskStatusForAction("draft", "resume")).toBe("active");
    expect(resolveTaskStatusForAction("blocked", "resume")).toBe("active");
    expect(resolveTaskStatusForAction("active", "archive")).toBe("archived");
  });

  it("advances repeating task schedules after execution failure", () => {
    const outcome = resolveFailedTaskExecutionOutcome({
      currentStatus: "active",
      scheduleType: "daily",
      scheduleConfig: {
        expression: "daily@09:00",
      },
      createdAt: new Date("2026-03-20T09:00:00.000Z"),
      failedAt: new Date("2026-03-21T09:00:00.000Z"),
    });

    expect(outcome.status).toBe("active");
    expect(outcome.nextRunAt?.toISOString()).toBe("2026-03-22T09:00:00.000Z");
  });

  it("blocks one-time tasks after execution failure", () => {
    const outcome = resolveFailedTaskExecutionOutcome({
      currentStatus: "active",
      scheduleType: "once",
      scheduleConfig: {
        expression: "once@09:00",
      },
      createdAt: new Date("2026-03-20T09:00:00.000Z"),
      failedAt: new Date("2026-03-21T09:00:00.000Z"),
    });

    expect(outcome.status).toBe("blocked");
    expect(outcome.nextRunAt).toBeNull();
  });

  it("marks one-time tasks as completed after successful execution", () => {
    const outcome = resolveSuccessfulTaskExecutionOutcome({
      currentStatus: "active",
      scheduleType: "once",
      scheduleConfig: {
        expression: "once@09:00",
      },
      createdAt: new Date("2026-03-20T09:00:00.000Z"),
      executedAt: new Date("2026-03-21T09:00:00.000Z"),
    });

    expect(outcome.status).toBe("completed");
    expect(outcome.nextRunAt).toBeNull();
  });

  it("marks blocked one-time tasks as completed after a successful retry", () => {
    const outcome = resolveSuccessfulTaskExecutionOutcome({
      currentStatus: "blocked",
      scheduleType: "once",
      scheduleConfig: {
        expression: "once@09:00",
      },
      createdAt: new Date("2026-03-20T09:00:00.000Z"),
      executedAt: new Date("2026-03-21T09:00:00.000Z"),
    });

    expect(outcome.status).toBe("completed");
    expect(outcome.nextRunAt).toBeNull();
  });

  it("reactivates blocked repeating tasks after a successful retry", () => {
    const outcome = resolveSuccessfulTaskExecutionOutcome({
      currentStatus: "blocked",
      scheduleType: "daily",
      scheduleConfig: {
        expression: "daily@09:00",
      },
      createdAt: new Date("2026-03-20T09:00:00.000Z"),
      executedAt: new Date("2026-03-21T09:00:00.000Z"),
    });

    expect(outcome.status).toBe("active");
    expect(outcome.nextRunAt?.toISOString()).toBe("2026-03-22T09:00:00.000Z");
  });

  it("keeps repeating tasks active after successful execution and advances the schedule", () => {
    const outcome = resolveSuccessfulTaskExecutionOutcome({
      currentStatus: "active",
      scheduleType: "daily",
      scheduleConfig: {
        expression: "daily@09:00",
      },
      createdAt: new Date("2026-03-20T09:00:00.000Z"),
      executedAt: new Date("2026-03-21T09:00:00.000Z"),
    });

    expect(outcome.status).toBe("active");
    expect(outcome.nextRunAt?.toISOString()).toBe("2026-03-22T09:00:00.000Z");
  });

  it("rejects unsupported task state transitions", () => {
    expect(() => resolveTaskStatusForAction("completed", "pause")).toThrow(
      "Task action is not allowed"
    );
    expect(() => resolveTaskStatusForAction("archived", "resume")).toThrow(
      "Task action is not allowed"
    );

    try {
      resolveTaskStatusForAction("archived", "resume");
      throw new Error("expected transition to throw");
    } catch (error) {
      expect(error).toBeInstanceOf(DigitalEmployeeError);
      expect((error as DigitalEmployeeError).code).toBe("task_action_not_allowed");
    }
  });

  it("finds a similar active task candidate using schedule, channel and audience", () => {
    const existing = findSimilarTaskCandidate({
      taskInput: {
        taskType: "scheduled_insight_report",
        goal: "每天晚上12点给老板发团队洞察报告",
        scheduleType: "daily",
        scheduleConfig: {
          expression: "daily@00:00",
        },
        targetAudience: ["boss"],
        deliveryChannel: "email",
        contentScope: ["org_summary"],
        toolRequirements: ["email.send"],
      },
      existingTasks: [
        {
          id: "task_1",
          status: "active",
          taskType: "scheduled_insight_report",
          goal: "每天晚上12点给老板发团队洞察报告（已存在）",
          scheduleType: "daily",
          scheduleConfig: {
            expression: "daily@00:00",
          },
          targetAudience: ["boss"],
          deliveryChannel: "email",
          contentScope: ["org_summary"],
          toolRequirements: ["email.send"],
        },
      ],
    });

    expect(existing?.id).toBe("task_1");
  });

  it("finds a task update candidate when the existing task stores a cron-like schedule expression", () => {
    const candidate = findTaskUpdateCandidate({
      message: "把 ceo@example.com 那个每天晚上11点的任务改成10点",
      taskDraft: {
        operation: "update",
        taskType: "scheduled_report",
        goal: "将原定每天晚上11点向 ceo@example.com 发送的任务改为每天晚上10点执行",
        schedule: "0 22 * * *",
        targetAudience: ["ceo@example.com"],
        deliveryChannel: "email",
        contentScope: [],
        toolRequirements: ["task.update"],
        missingFields: [],
        readyToExecute: true,
      },
      existingTasks: [
        {
          id: "task_cron",
          status: "active",
          taskType: "scheduled_report",
          goal: "每天晚上11点向老板（ceo@example.com）发送团队洞察报告，数据来源为销售团队日报汇总",
          scheduleType: "custom",
          scheduleConfig: {
            expression: "0 23 * * *",
          },
          targetAudience: ["ceo@example.com"],
          deliveryChannel: "email",
          contentScope: ["销售团队日报汇总", "团队洞察报告"],
          toolRequirements: ["email.send"],
        },
      ],
    });

    expect(candidate?.id).toBe("task_cron");
  });

  it("finds a task update candidate by matching the current schedule expression from the message", () => {
    const candidate = findTaskUpdateCandidate({
      message: "把那个每天12点的任务改成11点",
      taskDraft: {
        operation: "update",
        taskType: "scheduled_insight_report",
        goal: "把那个每天12点的任务改成11点",
        schedule: "daily@11:00",
        targetAudience: [],
        deliveryChannel: "unknown",
        contentScope: ["org_summary"],
        toolRequirements: [],
        missingFields: [],
        readyToExecute: true,
      },
      existingTasks: [
        {
          id: "task_1",
          status: "active",
          taskType: "scheduled_insight_report",
          goal: "每天12点给老板发团队洞察报告",
          scheduleType: "daily",
          scheduleConfig: {
            expression: "daily@00:00",
          },
          targetAudience: ["boss"],
          deliveryChannel: "email",
          contentScope: ["org_summary"],
          toolRequirements: ["email.send"],
        },
      ],
    });

    expect(candidate?.id).toBe("task_1");
  });
});
