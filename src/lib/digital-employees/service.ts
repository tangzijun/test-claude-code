import { and, desc, eq, inArray, lte } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  digitalEmployeeAdmins,
  digitalEmployeeChatMessages,
  digitalEmployeeMemories,
  digitalEmployeePersonas,
  digitalEmployeeRunAudits,
  digitalEmployeeRuns,
  digitalEmployeeTasks,
  digitalEmployees,
  orgMembers,
  user,
} from "@/lib/db/schema";
import { decideIntent, draftIdentityUpdate, draftTaskDelegation, postActionReason } from "@/lib/digital-employees/kernel";
import type {
  DigitalEmployee,
  DigitalEmployeeAdminCapability,
  DigitalEmployeeMemory,
  DigitalEmployeePersona,
  DigitalEmployeeRun,
  DigitalEmployeeTask,
  DigitalEmployeeStatus,
  TaskStatus,
} from "@/lib/digital-employees/types";
import type {
  KernelInput,
  ToolPromptContext,
  UserPromptContext,
} from "@/lib/digital-employees/os-types";
import type {
  IntentDecision,
  MemoryWriteRecommendation,
  TruthStateRecommendation,
} from "@/lib/digital-employees/os-protocols";
import { loadDigitalEmployeeContext } from "@/lib/digital-employees/runtime/context-loader";
import { buildRuntimeDraft } from "@/lib/digital-employees/runtime/draft-builder";
import { executeRuntimeDraft } from "@/lib/digital-employees/runtime/executor";
import { routeDigitalEmployeeInput } from "@/lib/digital-employees/runtime/input-router";
import { enforceDigitalEmployeePolicy } from "@/lib/digital-employees/runtime/policy-guard";
import { createRunAuditEvent, createRunRecord } from "@/lib/digital-employees/runtime/run-recorder";
import { renderTruthState } from "@/lib/digital-employees/runtime/truth-renderer";
import { resolveDigitalEmployeeToolPromptContexts } from "@/lib/digital-employees/tools/registry";
import type { IdentityUpdateDraft, TaskDelegationDraft } from "@/lib/digital-employees/os-protocols";
import type { RuntimeExecutionResult } from "@/lib/digital-employees/runtime/executor";
import {
  createDigitalEmployeeError,
} from "@/lib/digital-employees/errors";
import {
  createFailurePersistenceTx,
  persistDigitalEmployeeFailureArtifacts,
  persistDigitalEmployeeFailureArtifactsOrThrow,
} from "@/lib/digital-employees/failure-persistence";
import {
  type DigitalEmployeeEmailDeliveryResult,
} from "@/lib/digital-employees/email-delivery";
import { logDigitalEmployeeRuntimeError } from "@/lib/digital-employees/runtime-observability";
import { executeDigitalEmployeeTool } from "@/lib/digital-employees/tools/executor";
import {
  buildDigitalEmployeeBackgroundEventMessage,
  buildDigitalEmployeeChatMessages,
  buildDigitalEmployeeConversationSummary,
  type DigitalEmployeeChatMessage,
} from "@/lib/digital-employees/chat-messages";

export type DigitalEmployeeDirectoryItem = {
  id: string;
  name: string;
  status: DigitalEmployeeStatus;
  identity: string;
  responsibilitySummary: string;
  isAdmin: boolean;
  createdAt: Date;
  updatedAt: Date;
};

type CreateDigitalEmployeeInput = {
  name: string;
};

type NormalizedCreateDigitalEmployeeInput = {
  name: string;
  persona: {
    identity: string;
    responsibilities: string[];
    focusAreas: string[];
    communicationStyle: Record<string, unknown>;
    adminRules: Record<string, unknown>;
    memoryPreferences: Record<string, unknown>;
  };
};

type SimilarTaskCandidateInput = {
  taskInput: {
    taskType: string;
    scheduleType: string;
    scheduleConfig: Record<string, unknown> | null;
    targetAudience: string[];
    deliveryChannel: string;
    contentScope: string[];
    toolRequirements: string[];
  };
  existingTasks: Array<{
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
  }>;
};

type TaskUpdateCandidateInput = {
  message: string;
  taskDraft: TaskDelegationDraft;
  existingTasks: Array<{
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
    createdAt: Date;
    lastRunAt: Date | null;
  }>;
};

type BuildDigitalEmployeeMemoryRecordInput = {
  employeeId: string;
  runId: string;
  userId: string | null;
  recommendation: {
    shouldWrite: boolean;
    memoryType: string | null;
    summary: string | null;
    rationale: string | null;
  };
  createdAt?: Date;
};

type PersistableMemoryRecommendation = {
  shouldWrite: boolean;
  memoryType: string | null;
  summary: string | null;
  rationale: string | null;
};

export function normalizeCreateDigitalEmployeeInput(
  input: CreateDigitalEmployeeInput
): NormalizedCreateDigitalEmployeeInput {
  const name = input.name.trim();

  return {
    name,
    persona: {
      identity: "企业数字员工",
      responsibilities: ["响应成员提问", "协助管理员创建任务", "持续提供可治理的支持"],
      focusAreas: ["组织协作", "任务推进"],
      communicationStyle: {
        tone: "reliable",
        verbosity: "concise",
      },
      adminRules: {
        summary: "管理员可修改身份、职责和任务，普通成员仅可使用。",
      },
      memoryPreferences: {
        retain: ["结构化事实", "稳定偏好"],
      },
    },
  };
}

export function buildDigitalEmployeeMemoryRecord(
  input: BuildDigitalEmployeeMemoryRecordInput
): DigitalEmployeeMemory | null {
  if (
    !input.recommendation.shouldWrite ||
    !input.recommendation.memoryType ||
    !input.recommendation.summary
  ) {
    return null;
  }

  return {
    id: crypto.randomUUID(),
    employeeId: input.employeeId,
    runId: input.runId,
    memoryType: input.recommendation.memoryType,
    summary: input.recommendation.summary,
    rationale: input.recommendation.rationale,
    sourceType: "runtime_recommendation",
    status: "active",
    invalidatedAt: null,
    invalidatedBy: null,
    createdBy: input.userId,
    createdAt: input.createdAt ?? new Date(),
  };
}

export function resolvePersistableMemoryRecommendation(input: {
  recommendation: PersistableMemoryRecommendation | null;
  executionResult: Pick<RuntimeExecutionResult, "status" | "effectType">;
}): PersistableMemoryRecommendation {
  if (
    !input.recommendation ||
    input.executionResult.status !== "success" ||
    input.executionResult.effectType === "read_only"
  ) {
    return {
      shouldWrite: false,
      memoryType: null,
      summary: null,
      rationale: null,
    };
  }

  return input.recommendation;
}

async function listDigitalEmployeeMemorySummaries(
  employeeId: string,
  limitCount = 5
) {
  const rows = await db
    .select({
      summary: digitalEmployeeMemories.summary,
    })
    .from(digitalEmployeeMemories)
    .where(
      and(
        eq(digitalEmployeeMemories.employeeId, employeeId),
        eq(digitalEmployeeMemories.status, "active")
      )
    )
    .orderBy(desc(digitalEmployeeMemories.createdAt))
    .limit(limitCount);

  return rows.map((row) => row.summary);
}

export async function listDigitalEmployeeChatMessages(
  employeeId: string,
  limitCount = 24
): Promise<DigitalEmployeeChatMessage[]> {
  const rows = await db
    .select()
    .from(digitalEmployeeChatMessages)
    .where(eq(digitalEmployeeChatMessages.employeeId, employeeId))
    .orderBy(desc(digitalEmployeeChatMessages.createdAt))
    .limit(limitCount);

  return sortDigitalEmployeeChatMessagesChronologically(
    rows.map((row) => ({
      id: row.id,
      timestamp: row.createdAt.toISOString(),
      type: row.messageType as DigitalEmployeeChatMessage["type"],
      title: row.title ?? undefined,
      content: row.content,
      badge: row.badge ?? undefined,
      emphasis: (row.emphasis as DigitalEmployeeChatMessage["emphasis"] | null) ?? undefined,
      details: coerceJsonStringArray(row.details),
    }))
  );
}

const DIGITAL_EMPLOYEE_CHAT_MESSAGE_ORDER: Record<
  DigitalEmployeeChatMessage["type"],
  number
> = {
  user: 0,
  assistant: 1,
  process: 2,
  confirm: 3,
  task_result: 4,
  tool_result: 5,
  background_event: 6,
  error: 7,
};

export function sortDigitalEmployeeChatMessagesChronologically(
  messages: DigitalEmployeeChatMessage[]
) {
  return [...messages].sort((left, right) => {
    const leftTimestamp = typeof left.timestamp === "string" ? Date.parse(left.timestamp) : NaN;
    const rightTimestamp =
      typeof right.timestamp === "string" ? Date.parse(right.timestamp) : NaN;

    if (!Number.isNaN(leftTimestamp) && !Number.isNaN(rightTimestamp) && leftTimestamp !== rightTimestamp) {
      return leftTimestamp - rightTimestamp;
    }

    if (left.type !== right.type) {
      return DIGITAL_EMPLOYEE_CHAT_MESSAGE_ORDER[left.type] -
        DIGITAL_EMPLOYEE_CHAT_MESSAGE_ORDER[right.type];
    }

    return left.id.localeCompare(right.id);
  });
}

async function listDigitalEmployeeRecentConversationSummary(
  employeeId: string,
  limitCount = 6
) {
  const messages = await listDigitalEmployeeChatMessages(employeeId, limitCount);
  return messages.length > 0
    ? buildDigitalEmployeeConversationSummary(messages, limitCount)
    : null;
}

export function resolveDigitalEmployeeMemoryLimit(limitCount?: number) {
  if (limitCount == null) {
    return 50;
  }

  return Math.min(Math.max(limitCount, 1), 100);
}

export async function listDigitalEmployeeMemories(
  userId: string,
  employeeId: string,
  limitCount?: number,
  options?: {
    includeInvalidated?: boolean;
  }
) {
  const detail = await getDigitalEmployeeDetail(userId, employeeId);
  if (!detail) {
    return null;
  }

  const includeInvalidated = options?.includeInvalidated ?? true;

  const rows = await db
    .select()
    .from(digitalEmployeeMemories)
    .where(
      and(
        eq(digitalEmployeeMemories.employeeId, employeeId),
        includeInvalidated
          ? undefined
          : eq(digitalEmployeeMemories.status, "active")
      )
    )
    .orderBy(desc(digitalEmployeeMemories.createdAt))
    .limit(resolveDigitalEmployeeMemoryLimit(limitCount));

  return {
    viewer: detail.viewer,
    memories: rows,
  };
}

export async function invalidateDigitalEmployeeMemory(input: {
  userId: string;
  employeeId: string;
  memoryId: string;
}) {
  const detail = await getDigitalEmployeeDetail(input.userId, input.employeeId);
  if (!detail || !detail.viewer.capabilities.includes("memory_manage")) {
    throw createDigitalEmployeeError("forbidden", "Forbidden");
  }

  const [memory] = await db
    .select()
    .from(digitalEmployeeMemories)
    .where(
      and(
        eq(digitalEmployeeMemories.id, input.memoryId),
        eq(digitalEmployeeMemories.employeeId, input.employeeId)
      )
    )
    .limit(1);

  if (!memory) {
    throw createDigitalEmployeeError("not_found", "Not found");
  }

  if (memory.status === "invalidated") {
    throw createDigitalEmployeeError(
      "memory_already_invalidated",
      "Memory already invalidated"
    );
  }

  const now = new Date();
  const artifacts = buildMemoryInvalidationRunArtifacts({
    employeeId: input.employeeId,
    memoryId: input.memoryId,
    summary: memory.summary,
    sourceType: memory.sourceType,
    userId: input.userId,
  });
  try {
    await db.transaction(async (tx) => {
      await tx
        .update(digitalEmployeeMemories)
        .set({
          status: "invalidated",
          invalidatedAt: now,
          invalidatedBy: input.userId,
        })
        .where(eq(digitalEmployeeMemories.id, input.memoryId));

      await tx.insert(digitalEmployeeRuns).values(artifacts.run);
      await tx.insert(digitalEmployeeRunAudits).values(artifacts.audits);
    });
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown memory governance error";
    logDigitalEmployeeRuntimeError({
      logContext: `memory invalidation failed for ${input.memoryId}`,
      employeeId: input.employeeId,
      memoryId: input.memoryId,
      triggerType: "event_run",
      errorCode: "runtime_execution_failed",
      errorMessage,
      error,
    });

    const failedArtifacts = buildFailedMemoryGovernanceRunArtifacts({
      employeeId: input.employeeId,
      memoryId: input.memoryId,
      summary: memory.summary,
      userId: input.userId,
      errorMessage,
      action: "memory_invalidation",
    });

    await persistDigitalEmployeeFailureArtifactsOrThrow({
      code: "runtime_execution_failed",
      message: errorMessage,
      logContext: `memory invalidation failure for ${input.memoryId}`,
      artifacts: failedArtifacts,
    });
  }

  return {
    id: input.memoryId,
    status: "invalidated" as const,
    invalidatedAt: now,
    invalidatedBy: input.userId,
  };
}

export async function reactivateDigitalEmployeeMemory(input: {
  userId: string;
  employeeId: string;
  memoryId: string;
}) {
  const detail = await getDigitalEmployeeDetail(input.userId, input.employeeId);
  if (!detail || !detail.viewer.capabilities.includes("memory_manage")) {
    throw createDigitalEmployeeError("forbidden", "Forbidden");
  }

  const [memory] = await db
    .select()
    .from(digitalEmployeeMemories)
    .where(
      and(
        eq(digitalEmployeeMemories.id, input.memoryId),
        eq(digitalEmployeeMemories.employeeId, input.employeeId)
      )
    )
    .limit(1);

  if (!memory) {
    throw createDigitalEmployeeError("not_found", "Not found");
  }

  if (memory.status !== "invalidated") {
    throw createDigitalEmployeeError("memory_already_active", "Memory is already active");
  }

  const now = new Date();
  const artifacts = buildMemoryReactivationRunArtifacts({
    employeeId: input.employeeId,
    memoryId: input.memoryId,
    summary: memory.summary,
    sourceType: memory.sourceType,
    userId: input.userId,
  });
  try {
    await db.transaction(async (tx) => {
      await tx
        .update(digitalEmployeeMemories)
        .set({
          status: "active",
          invalidatedAt: null,
          invalidatedBy: null,
        })
        .where(eq(digitalEmployeeMemories.id, input.memoryId));

      await tx.insert(digitalEmployeeRuns).values(artifacts.run);
      await tx.insert(digitalEmployeeRunAudits).values(artifacts.audits);
    });
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown memory governance error";
    logDigitalEmployeeRuntimeError({
      logContext: `memory reactivation failed for ${input.memoryId}`,
      employeeId: input.employeeId,
      memoryId: input.memoryId,
      triggerType: "event_run",
      errorCode: "runtime_execution_failed",
      errorMessage,
      error,
    });

    const failedArtifacts = buildFailedMemoryGovernanceRunArtifacts({
      employeeId: input.employeeId,
      memoryId: input.memoryId,
      summary: memory.summary,
      userId: input.userId,
      errorMessage,
      action: "memory_reactivation",
    });

    await persistDigitalEmployeeFailureArtifactsOrThrow({
      code: "runtime_execution_failed",
      message: errorMessage,
      logContext: `memory reactivation failure for ${input.memoryId}`,
      artifacts: failedArtifacts,
    });
  }

  return {
    id: input.memoryId,
    status: "active" as const,
    invalidatedAt: null,
    invalidatedBy: null,
    reactivatedAt: now,
  };
}

export function buildMemoryInvalidationRunArtifacts(input: {
  employeeId: string;
  memoryId: string;
  summary: string;
  sourceType: string;
  userId: string;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const run = createRunRecord({
    employeeId: input.employeeId,
    triggerType: "event_run",
    intentType: "memory_update",
    triggeredBy: input.userId,
    inputSummary: `标记长期记忆失效：${input.summary}`,
    now,
  });

  const truthState = {
    state: "已创建" as const,
    reason: "系统已将长期记忆标记为失效。",
  };

  const persistedRun = {
    ...run,
    status: "completed" as const,
    truthState: truthState.state,
    draftType: null,
    resultSummary: "长期记忆已标记失效",
    resultPayload: {
      memoryId: input.memoryId,
      status: "invalidated",
      summary: input.summary,
    },
    finishedAt: now,
  };

  const audits = [
    createRunAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      eventType: "memory_invalidated",
      payload: {
        memoryId: input.memoryId,
        summary: input.summary,
        sourceType: input.sourceType,
      },
      createdBy: input.userId,
      createdAt: now,
    }),
    createRunAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      eventType: "truth_rendered",
      payload: truthState,
      createdBy: input.userId,
      createdAt: now,
    }),
  ];

  return {
    run: persistedRun,
    audits,
  };
}

export function buildMemoryReactivationRunArtifacts(input: {
  employeeId: string;
  memoryId: string;
  summary: string;
  sourceType: string;
  userId: string;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const run = createRunRecord({
    employeeId: input.employeeId,
    triggerType: "event_run",
    intentType: "memory_update",
    triggeredBy: input.userId,
    inputSummary: `恢复长期记忆有效状态：${input.summary}`,
    now,
  });

  const truthState = {
    state: "已创建" as const,
    reason: "系统已将长期记忆恢复为有效状态。",
  };

  const persistedRun = {
    ...run,
    status: "completed" as const,
    truthState: truthState.state,
    draftType: null,
    resultSummary: "长期记忆已恢复有效",
    resultPayload: {
      memoryId: input.memoryId,
      status: "active",
      summary: input.summary,
    },
    finishedAt: now,
  };

  const audits = [
    createRunAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      eventType: "memory_reactivated",
      payload: {
        memoryId: input.memoryId,
        summary: input.summary,
        sourceType: input.sourceType,
      },
      createdBy: input.userId,
      createdAt: now,
    }),
    createRunAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      eventType: "truth_rendered",
      payload: truthState,
      createdBy: input.userId,
      createdAt: now,
    }),
  ];

  return {
    run: persistedRun,
    audits,
  };
}

export function buildFailedMemoryGovernanceRunArtifacts(input: {
  employeeId: string;
  memoryId: string;
  summary: string;
  userId: string;
  errorMessage: string;
  action: "memory_invalidation" | "memory_reactivation";
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const isInvalidation = input.action === "memory_invalidation";
  const run = createRunRecord({
    employeeId: input.employeeId,
    triggerType: "event_run",
    intentType: "memory_update",
    triggeredBy: input.userId,
    inputSummary: isInvalidation
      ? `标记长期记忆失效：${input.summary}`
      : `恢复长期记忆有效状态：${input.summary}`,
    now,
  });

  const truthState = {
    state: "未完成" as const,
    reason: isInvalidation
      ? "系统尝试将长期记忆标记为失效，但执行失败。"
      : "系统尝试将长期记忆恢复为有效状态，但执行失败。",
  };

  const persistedRun = {
    ...run,
    status: "failed" as const,
    truthState: truthState.state,
    draftType: null,
    resultSummary: isInvalidation ? "长期记忆失效失败" : "长期记忆恢复失败",
    resultPayload: {
      memoryId: input.memoryId,
      summary: input.summary,
      executionSource: "manual_governance",
      action: input.action,
      errorMessage: input.errorMessage,
    },
    errorCode: "runtime_execution_failed" as const,
    errorMessage: input.errorMessage,
    finishedAt: now,
  };

  const audits = [
    createRunAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      eventType: "execution_failed",
      payload: {
        memoryId: input.memoryId,
        executionSource: "manual_governance",
        action: input.action,
        errorMessage: input.errorMessage,
      },
      createdBy: input.userId,
      createdAt: now,
    }),
    createRunAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      eventType: "truth_rendered",
      payload: truthState,
      createdBy: input.userId,
      createdAt: now,
    }),
  ];

  return {
    run: persistedRun,
    audits,
  };
}

export function buildDigitalEmployeeDirectoryItem(input: {
  employee: DigitalEmployee;
  persona: DigitalEmployeePersona;
  isAdmin: boolean;
}): DigitalEmployeeDirectoryItem {
  return {
    id: input.employee.id,
    name: input.employee.name,
    status: input.employee.status,
    identity: input.persona.identity,
    responsibilitySummary: input.persona.responsibilities.join(" / "),
    isAdmin: input.isAdmin,
    createdAt: input.employee.createdAt,
    updatedAt: input.employee.updatedAt,
  };
}

export function buildDigitalEmployeeAvailableTools(toolKeys: string[]) {
  return resolveDigitalEmployeeToolPromptContexts(toolKeys);
}

export function findSimilarTaskCandidate(input: SimilarTaskCandidateInput) {
  return (
    input.existingTasks.find((task) => {
      if (!["draft", "active", "paused", "blocked"].includes(task.status)) {
        return false;
      }

      const nextExpression =
        typeof input.taskInput.scheduleConfig?.expression === "string"
          ? input.taskInput.scheduleConfig.expression
          : null;
      const currentExpression =
        typeof task.scheduleConfig?.expression === "string"
          ? task.scheduleConfig.expression
          : null;

      return (
        task.taskType === input.taskInput.taskType &&
        task.deliveryChannel === input.taskInput.deliveryChannel &&
        task.scheduleType === input.taskInput.scheduleType &&
        currentExpression === nextExpression &&
        task.targetAudience.join("|") === input.taskInput.targetAudience.join("|")
      );
    }) ?? null
  );
}

export function coerceJsonStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === "string");
  }

  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed)
        ? parsed.filter((item): item is string => typeof item === "string")
        : [];
    } catch {
      return [];
    }
  }

  return [];
}

export function coerceJsonRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }

  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : {};
    } catch {
      return {};
    }
  }

  return {};
}

export function buildPersonaPatchFromDraft(draft: IdentityUpdateDraft) {
  return draft.patch;
}

export function buildTaskCreateInputFromDraft(draft: TaskDelegationDraft) {
  const schedule = normalizePersistableTaskScheduleExpression(draft.schedule);

  return {
    taskType: draft.taskType,
    goal: draft.goal,
    scheduleType: schedule?.scheduleType ?? "custom",
    scheduleConfig: schedule?.scheduleConfig ?? null,
    targetAudience: draft.targetAudience,
    deliveryChannel: draft.deliveryChannel,
    contentScope: draft.contentScope,
    toolRequirements: draft.toolRequirements,
  };
}

export function buildTaskUpdatePatchFromDraft(draft: TaskDelegationDraft) {
  const schedule = normalizePersistableTaskScheduleExpression(draft.schedule);

  return {
    goal: draft.goal,
    scheduleType: schedule?.scheduleType ?? "custom",
    scheduleConfig: schedule?.scheduleConfig ?? null,
  };
}

export function normalizePersistableTaskScheduleExpression(
  schedule: string | null | undefined
) {
  const normalized = normalizeComparableTaskScheduleExpression(schedule);
  if (!normalized) {
    return null;
  }

  return {
    scheduleType: normalized.split("@")[0] ?? "custom",
    scheduleConfig: {
      expression: normalized,
    },
  };
}

export function normalizeTaskScheduleExpression(schedule: string) {
  const normalized = schedule.trim();
  if (!/^(daily|weekly|once|custom)@\d{2}:\d{2}$/.test(normalized)) {
    throw createDigitalEmployeeError(
      "invalid_task_schedule_expression",
      "Invalid task schedule expression"
    );
  }

  return {
    scheduleType: normalized.split("@")[0] ?? "custom",
    scheduleConfig: {
      expression: normalized,
    },
  };
}

export function resolveNextTaskRunAt(
  task: Pick<DigitalEmployeeTask, "status" | "scheduleType" | "scheduleConfig" | "createdAt" | "lastRunAt">,
  now: Date
) {
  if (task.status !== "active") {
    return null;
  }

  const expression =
    typeof task.scheduleConfig?.expression === "string"
      ? task.scheduleConfig.expression
      : null;

  if (!expression) {
    return null;
  }

  const [, rawTime] = expression.split("@");
  if (!rawTime) {
    return null;
  }

  const [hourText, minuteText] = rawTime.split(":");
  const hour = Number.parseInt(hourText ?? "", 10);
  const minute = Number.parseInt(minuteText ?? "", 10);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) {
    return null;
  }

  if (task.scheduleType === "daily") {
    const candidate = new Date(now);
    candidate.setHours(hour, minute, 0, 0);
    if (candidate <= now) {
      candidate.setDate(candidate.getDate() + 1);
    }
    return candidate;
  }

  if (task.scheduleType === "weekly") {
    const reference = task.lastRunAt ?? task.createdAt;
    const targetWeekday = reference.getDay();
    const candidate = new Date(now);
    candidate.setHours(hour, minute, 0, 0);
    const dayDelta = (targetWeekday - candidate.getDay() + 7) % 7;
    candidate.setDate(candidate.getDate() + dayDelta);
    if (candidate <= now) {
      candidate.setDate(candidate.getDate() + 7);
    }
    return candidate;
  }

  if (task.scheduleType === "once") {
    const candidate = new Date(now);
    candidate.setHours(hour, minute, 0, 0);
    if (candidate <= now) {
      return null;
    }
    return candidate;
  }

  return null;
}

export type DigitalEmployeeTaskAction = "pause" | "resume" | "archive";

export function resolveTaskStatusForAction(
  currentStatus: TaskStatus,
  action: DigitalEmployeeTaskAction
): TaskStatus {
  if (action === "pause" && ["active", "draft", "blocked"].includes(currentStatus)) {
    return "paused";
  }

  if (action === "resume" && ["paused", "blocked", "draft"].includes(currentStatus)) {
    return "active";
  }

  if (
    action === "archive" &&
    ["draft", "active", "paused", "blocked", "completed"].includes(currentStatus)
  ) {
    return "archived";
  }

  throw createDigitalEmployeeError("task_action_not_allowed", "Task action is not allowed");
}

export function resolveFailedTaskExecutionOutcome(input: {
  currentStatus: TaskStatus;
  scheduleType: string;
  scheduleConfig: Record<string, unknown> | null;
  createdAt: Date;
  failedAt: Date;
}) {
  const nextStatus: TaskStatus =
    input.scheduleType === "once" && input.currentStatus === "active"
      ? "blocked"
      : input.currentStatus;

  const nextRunAt =
    nextStatus === "active"
      ? buildNextRunAtForTask({
          status: nextStatus,
          scheduleType: input.scheduleType,
          scheduleConfig: input.scheduleConfig,
          createdAt: input.createdAt,
          lastRunAt: input.failedAt,
          now: input.failedAt,
        })
      : null;

  return {
    status: nextStatus,
    nextRunAt,
  };
}

export function resolveSuccessfulTaskExecutionOutcome(input: {
  currentStatus: TaskStatus;
  scheduleType: string;
  scheduleConfig: Record<string, unknown> | null;
  createdAt: Date;
  executedAt: Date;
}) {
  const nextStatus: TaskStatus =
    input.scheduleType === "once" &&
    ["active", "blocked", "paused", "draft"].includes(input.currentStatus)
      ? "completed"
      : input.currentStatus === "blocked"
        ? "active"
      : input.currentStatus;

  const nextRunAt =
    nextStatus === "active"
      ? buildNextRunAtForTask({
          status: nextStatus,
          scheduleType: input.scheduleType,
          scheduleConfig: input.scheduleConfig,
          createdAt: input.createdAt,
          lastRunAt: input.executedAt,
          now: input.executedAt,
        })
      : null;

  return {
    status: nextStatus,
    nextRunAt,
  };
}

export function findTaskUpdateCandidate(input: TaskUpdateCandidateInput) {
  if (input.taskDraft.operation !== "update") {
    return null;
  }

  const nextScheduleExpression = normalizeComparableTaskScheduleExpression(
    input.taskDraft.schedule
  );
  const referencedExpressions = extractScheduleExpressionsFromMessage(input.message)
    .map((expression) => normalizeComparableTaskScheduleExpression(expression))
    .filter(
      (expression): expression is string =>
        expression !== null && expression !== nextScheduleExpression
    );

  const candidates = input.existingTasks.filter((task) => {
    if (!["draft", "active", "paused", "blocked"].includes(task.status)) {
      return false;
    }

    if (task.taskType !== input.taskDraft.taskType) {
      return false;
    }

    if (
      input.taskDraft.deliveryChannel !== "unknown" &&
      task.deliveryChannel !== input.taskDraft.deliveryChannel
    ) {
      return false;
    }

    if (
      input.taskDraft.targetAudience.length > 0 &&
      task.targetAudience.join("|") !== input.taskDraft.targetAudience.join("|")
    ) {
      return false;
    }

    if (referencedExpressions.length === 0) {
      return true;
    }

    const currentExpression =
      typeof task.scheduleConfig?.expression === "string"
        ? normalizeComparableTaskScheduleExpression(task.scheduleConfig.expression)
        : null;

    return currentExpression !== null && referencedExpressions.includes(currentExpression);
  });

  return candidates.length === 1 ? candidates[0] : null;
}

function extractScheduleExpressionsFromMessage(message: string) {
  if (!message.includes("每天")) {
    return [];
  }

  return Array.from(
    message.matchAll(/(早上|上午|中午|下午|晚上)?\s*(\d{1,2})点/g)
  )
    .map((match) => {
      const dayPart = match[1] ?? "";
      const rawHour = Number.parseInt(match[2] ?? "", 10);
      if (!Number.isFinite(rawHour) || rawHour < 0 || rawHour > 23) {
        return null;
      }

      let normalizedHour = rawHour;
      if ((dayPart === "晚上" || dayPart === "下午") && rawHour < 12) {
        normalizedHour = rawHour + 12;
      } else if (!dayPart && rawHour === 12) {
        normalizedHour = 0;
      }

      return `daily@${normalizedHour.toString().padStart(2, "0")}:00`;
    })
    .filter((value): value is string => value !== null);
}

function normalizeComparableTaskScheduleExpression(expression: string | null | undefined) {
  if (!expression) {
    return null;
  }

  const normalized = expression.trim();

  if (/^(daily|weekly|once|custom)@\d{2}:\d{2}$/.test(normalized)) {
    return normalized;
  }

  const cronMatch = normalized.match(
    /^(\d{1,2})\s+(\d{1,2})\s+\*\s+\*\s+\*$/
  );
  if (!cronMatch) {
    return null;
  }

  const minute = Number.parseInt(cronMatch[1] ?? "", 10);
  const hour = Number.parseInt(cronMatch[2] ?? "", 10);
  if (
    !Number.isFinite(minute) ||
    !Number.isFinite(hour) ||
    minute < 0 ||
    minute > 59 ||
    hour < 0 ||
    hour > 23
  ) {
    return null;
  }

  return `daily@${hour.toString().padStart(2, "0")}:${minute
    .toString()
    .padStart(2, "0")}`;
}

export function buildRunPersistencePatch(input: {
  draftType: "identity_update" | "task_delegation" | null;
  executionResult: RuntimeExecutionResult;
  truthState: {
    state: DigitalEmployeeRun["truthState"];
    reason: string;
  };
  taskId?: string | null;
  finishedAt?: Date;
}) {
  return {
    taskId: input.taskId ?? null,
    status:
      input.executionResult.status === "success"
        ? "completed"
        : input.executionResult.status === "blocked"
          ? "draft_ready"
          : "failed",
    truthState: input.truthState.state,
    draftType: input.draftType,
    resultSummary: input.executionResult.summary,
    resultPayload: input.executionResult.payload,
    errorCode: input.executionResult.status === "failed" ? "runtime_execution_failed" : null,
    errorMessage: input.executionResult.status === "failed" ? input.executionResult.summary : null,
    finishedAt: input.finishedAt ?? new Date(),
  } satisfies Pick<
    DigitalEmployeeRun,
    | "taskId"
    | "status"
    | "truthState"
    | "draftType"
    | "resultSummary"
    | "resultPayload"
    | "errorCode"
    | "errorMessage"
    | "finishedAt"
  >;
}

export function buildToolInvocationAuditEvent(input: {
  runId: string;
  employeeId: string;
  toolKey: string;
  goal?: string | null;
  createdBy: string | null;
  createdAt?: Date;
}) {
  return createRunAuditEvent({
    runId: input.runId,
    employeeId: input.employeeId,
    eventType: "tool_invoked",
    payload: {
      toolKey: input.toolKey,
      ...(input.goal ? { goal: input.goal } : {}),
    },
    createdBy: input.createdBy,
    createdAt: input.createdAt,
  });
}

export function hasToolInvocationAuditEvent(
  audits: Array<ReturnType<typeof createRunAuditEvent>>,
  input: {
    toolKey: string;
    goal?: string | null;
  }
) {
  return audits.some((audit) => {
    if (audit.eventType !== "tool_invoked") {
      return false;
    }

    const payload = coerceJsonRecord(audit.payload);
    const auditGoal = typeof payload.goal === "string" ? payload.goal : null;

    return payload.toolKey === input.toolKey && auditGoal === (input.goal ?? null);
  });
}

export function buildTaskScheduleUpdateRunArtifacts(input: {
  employeeId: string;
  taskId: string;
  goal: string;
  schedule: string;
  userId: string;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const run = createRunRecord({
    employeeId: input.employeeId,
    triggerType: "event_run",
    intentType: "task_create_or_update",
    triggeredBy: input.userId,
    inputSummary: `编辑任务调度：${input.goal}`,
    now,
  });

  const truthState = {
    state: "已创建" as const,
    reason: "系统已更新长期任务。",
  };
  const memory = buildDigitalEmployeeMemoryRecord({
    employeeId: input.employeeId,
    runId: run.id,
    userId: input.userId,
    recommendation: {
      shouldWrite: true,
      memoryType: "observation",
      summary: truthState.reason,
      rationale: "该治理动作会影响后续数字员工行为",
    },
    createdAt: now,
  });

  const persistedRun = {
    ...run,
    taskId: input.taskId,
    status: "completed" as const,
    truthState: truthState.state,
    draftType: "task_delegation" as const,
    resultSummary: "长期任务已更新",
    resultPayload: {
      operation: "update",
      taskId: input.taskId,
      schedule: input.schedule,
    },
    finishedAt: now,
  };

  const audits = [
    buildToolInvocationAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      toolKey: "task.update",
      goal: input.goal,
      createdBy: input.userId,
      createdAt: now,
    }),
    createRunAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      eventType: "task_updated",
      payload: {
        taskId: input.taskId,
        goal: input.goal,
        nextSchedule: input.schedule,
      },
      createdBy: input.userId,
      createdAt: now,
    }),
    createRunAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      eventType: "truth_rendered",
      payload: truthState,
      createdBy: input.userId,
      createdAt: now,
    }),
    ...(memory
      ? [
          createRunAuditEvent({
            runId: run.id,
            employeeId: input.employeeId,
            eventType: "memory_written",
            payload: {
              memoryId: memory.id,
              memoryType: memory.memoryType,
              summary: memory.summary,
            },
            createdBy: input.userId,
            createdAt: now,
          }),
        ]
      : []),
  ];

  return {
    run: persistedRun,
    audits,
    memory,
  };
}

export function buildTaskStatusUpdateRunArtifacts(input: {
  employeeId: string;
  taskId: string;
  goal: string;
  action: DigitalEmployeeTaskAction;
  nextStatus: TaskStatus;
  userId: string;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const run = createRunRecord({
    employeeId: input.employeeId,
    triggerType: "event_run",
    intentType: "task_create_or_update",
    triggeredBy: input.userId,
    inputSummary: `更新任务状态：${input.goal}`,
    now,
  });

  const actionLabel =
    input.action === "pause"
      ? "暂停"
      : input.action === "resume"
        ? "恢复"
        : input.action === "archive"
          ? "归档"
          : "更新";
  const truthReason =
    input.action === "pause"
      ? "系统已暂停长期任务。"
      : input.action === "resume"
        ? "系统已恢复长期任务。"
        : "系统已归档长期任务。";

  const truthState = {
    state: "已创建" as const,
    reason: truthReason,
  };
  const memory = buildDigitalEmployeeMemoryRecord({
    employeeId: input.employeeId,
    runId: run.id,
    userId: input.userId,
    recommendation: {
      shouldWrite: true,
      memoryType: "observation",
      summary: truthState.reason,
      rationale: "该治理动作会影响后续数字员工行为",
    },
    createdAt: now,
  });

  const persistedRun = {
    ...run,
    taskId: input.taskId,
    status: "completed" as const,
    truthState: truthState.state,
    draftType: "task_delegation" as const,
    resultSummary: `长期任务已${actionLabel}`,
    resultPayload: {
      operation: "status_update",
      taskId: input.taskId,
      action: input.action,
      nextStatus: input.nextStatus,
    },
    finishedAt: now,
  };

  const audits = [
    buildToolInvocationAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      toolKey: "task.update",
      goal: input.goal,
      createdBy: input.userId,
      createdAt: now,
    }),
    createRunAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      eventType: "task_status_updated",
      payload: {
        taskId: input.taskId,
        goal: input.goal,
        action: input.action,
        nextStatus: input.nextStatus,
      },
      createdBy: input.userId,
      createdAt: now,
    }),
    createRunAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      eventType: "truth_rendered",
      payload: truthState,
      createdBy: input.userId,
      createdAt: now,
    }),
    ...(memory
      ? [
          createRunAuditEvent({
            runId: run.id,
            employeeId: input.employeeId,
            eventType: "memory_written",
            payload: {
              memoryId: memory.id,
              memoryType: memory.memoryType,
              summary: memory.summary,
              sourceType: memory.sourceType,
            },
            createdBy: input.userId,
            createdAt: now,
          }),
        ]
      : []),
  ];

  return {
    run: persistedRun,
    audits,
    memory,
  };
}

export function buildDirectTaskCreationRunArtifacts(input: {
  employeeId: string;
  taskId: string;
  goal: string;
  userId: string;
  schedule: string | null;
  targetAudience: string[];
  deliveryChannel: string;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const run = createRunRecord({
    employeeId: input.employeeId,
    triggerType: "event_run",
    intentType: "task_create_or_update",
    triggeredBy: input.userId,
    inputSummary: `直接创建长期任务：${input.goal}`,
    now,
  });

  const truthState = {
    state: "已创建" as const,
    reason: "系统已创建长期任务。",
  };
  const memory = buildDigitalEmployeeMemoryRecord({
    employeeId: input.employeeId,
    runId: run.id,
    userId: input.userId,
    recommendation: {
      shouldWrite: true,
      memoryType: "observation",
      summary: truthState.reason,
      rationale: "该治理动作会影响后续数字员工行为",
    },
    createdAt: now,
  });

  const persistedRun = {
    ...run,
    taskId: input.taskId,
    status: "completed" as const,
    truthState: truthState.state,
    draftType: "task_delegation" as const,
    resultSummary: "长期任务已创建",
    resultPayload: {
      operation: "create",
      taskId: input.taskId,
      schedule: input.schedule,
      targetAudience: input.targetAudience,
      deliveryChannel: input.deliveryChannel,
    },
    finishedAt: now,
  };

  const audits = [
    buildToolInvocationAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      toolKey: "task.create",
      goal: input.goal,
      createdBy: input.userId,
      createdAt: now,
    }),
    createRunAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      eventType: "task_created",
      payload: {
        taskId: input.taskId,
        goal: input.goal,
      },
      createdBy: input.userId,
      createdAt: now,
    }),
    createRunAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      eventType: "truth_rendered",
      payload: truthState,
      createdBy: input.userId,
      createdAt: now,
    }),
    ...(memory
      ? [
          createRunAuditEvent({
            runId: run.id,
            employeeId: input.employeeId,
            eventType: "memory_written",
            payload: {
              memoryId: memory.id,
              memoryType: memory.memoryType,
              summary: memory.summary,
              sourceType: memory.sourceType,
            },
            createdBy: input.userId,
            createdAt: now,
          }),
        ]
      : []),
  ];

  return {
    run: persistedRun,
    audits,
    memory,
  };
}

export function buildFailedDirectTaskCreationRunArtifacts(input: {
  employeeId: string;
  taskId: string;
  goal: string;
  userId: string;
  errorMessage: string;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const run = createRunRecord({
    employeeId: input.employeeId,
    triggerType: "event_run",
    intentType: "task_create_or_update",
    triggeredBy: input.userId,
    inputSummary: `直接创建长期任务：${input.goal}`,
    now,
  });

  const truthState = {
    state: "未完成" as const,
    reason: "系统尝试创建长期任务，但执行失败。",
  };

  const persistedRun = {
    ...run,
    taskId: input.taskId,
    status: "failed" as const,
    truthState: truthState.state,
    draftType: "task_delegation" as const,
    resultSummary: "长期任务创建失败",
    resultPayload: {
      operation: "create",
      taskId: input.taskId,
      executionSource: "manual_governance",
      errorMessage: input.errorMessage,
    },
    errorCode: "runtime_execution_failed" as const,
    errorMessage: input.errorMessage,
    finishedAt: now,
  };

  const audits = [
    buildToolInvocationAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      toolKey: "task.create",
      goal: input.goal,
      createdBy: input.userId,
      createdAt: now,
    }),
    createRunAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      eventType: "execution_failed",
      payload: {
        taskId: input.taskId,
        goal: input.goal,
        executionSource: "manual_governance",
        action: "task_create",
        errorMessage: input.errorMessage,
      },
      createdBy: input.userId,
      createdAt: now,
    }),
    createRunAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      eventType: "truth_rendered",
      payload: truthState,
      createdBy: input.userId,
      createdAt: now,
    }),
  ];

  return {
    run: persistedRun,
    audits,
  };
}

export function buildScheduledTaskRunArtifacts(input: {
  employeeId: string;
  taskId: string;
  goal: string;
  triggeredAt: Date;
  triggeredBy?: string | null;
  inputSummary?: string;
  resultSummary?: string;
  truthReason?: string;
  executionSource?: "scheduler" | "manual";
  delivery?: DigitalEmployeeEmailDeliveryResult | null;
}) {
  const run = createRunRecord({
    employeeId: input.employeeId,
    triggerType: "task_run",
    intentType: "task_execution",
    triggeredBy: input.triggeredBy ?? null,
    inputSummary: input.inputSummary ?? `按调度执行任务：${input.goal}`,
    now: input.triggeredAt,
  });

  const truthState = {
    state: "已执行" as const,
    reason:
      input.truthReason ??
      (input.delivery?.channel === "email"
        ? "系统已通过邮件发送长期任务结果。"
        : "系统已按调度执行长期任务。"),
  };
  const memory = buildDigitalEmployeeMemoryRecord({
    employeeId: input.employeeId,
    runId: run.id,
    userId: null,
    recommendation: {
      shouldWrite: true,
      memoryType: "observation",
      summary: truthState.reason,
      rationale: "该执行结果会影响后续数字员工行为",
    },
    createdAt: input.triggeredAt,
  });

  const persistedRun = {
    ...run,
    taskId: input.taskId,
    status: "completed" as const,
    truthState: truthState.state,
    draftType: null,
    resultSummary:
      input.resultSummary ??
      (input.delivery?.channel === "email"
        ? "长期任务已通过邮件发送"
        : "长期任务已按调度执行"),
    resultPayload: {
      taskId: input.taskId,
      goal: input.goal,
      triggeredAt: input.triggeredAt.toISOString(),
      executionSource: input.executionSource ?? "scheduler",
      ...(input.delivery
        ? {
            deliveryChannel: input.delivery.channel,
            deliveryId: input.delivery.deliveryId,
            deliveredAt: input.delivery.deliveredAt,
          }
        : {}),
    },
    startedAt: input.triggeredAt,
    finishedAt: input.triggeredAt,
  };

  const audits = [
    buildToolInvocationAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      toolKey: "task.execute",
      goal: input.goal,
      createdBy: null,
      createdAt: input.triggeredAt,
    }),
    createRunAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      eventType: "task_executed",
      payload: {
        taskId: input.taskId,
        goal: input.goal,
        executionSource: input.executionSource ?? "scheduler",
      },
      createdBy: input.triggeredBy ?? null,
      createdAt: input.triggeredAt,
    }),
    createRunAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      eventType: "truth_rendered",
      payload: truthState,
      createdBy: input.triggeredBy ?? null,
      createdAt: input.triggeredAt,
    }),
    ...(memory
      ? [
          createRunAuditEvent({
            runId: run.id,
            employeeId: input.employeeId,
            eventType: "memory_written",
            payload: {
              memoryId: memory.id,
              memoryType: memory.memoryType,
              summary: memory.summary,
            },
            createdBy: input.triggeredBy ?? null,
            createdAt: input.triggeredAt,
          }),
        ]
      : []),
  ];

  return {
    run: persistedRun,
    audits,
    memory,
  };
}

async function maybeDeliverDigitalEmployeeTaskEmail(input: {
  employeeId: string;
  taskId: string;
  goal: string;
  targetAudience: string[];
  deliveryChannel: string;
  toolRequirements: string[];
  triggeredBy: string | null;
  triggeredAt: Date;
  executionSource: "scheduler" | "manual";
}) {
  if (input.deliveryChannel !== "email") {
    return null;
  }

  if (!input.toolRequirements.includes("email.send")) {
    return null;
  }

  const result = await executeDigitalEmployeeTool({
    toolKey: "email.send",
    employeeId: input.employeeId,
    taskId: input.taskId,
    triggeredBy: input.triggeredBy,
    triggeredAt: input.triggeredAt,
    payload: {
      goal: input.goal,
      targetAudience: input.targetAudience,
      executionSource: input.executionSource,
    },
  });

  if (result.status !== "completed") {
    return null;
  }

  if (
    result.payload?.deliveryChannel !== "email" ||
    typeof result.payload.deliveryId !== "string" ||
    typeof result.payload.deliveredAt !== "string"
  ) {
    throw new Error('digital employee email tool executor returned an invalid payload');
  }

  return {
    channel: "email",
    deliveryId: result.payload.deliveryId,
    deliveredAt: result.payload.deliveredAt,
  } satisfies DigitalEmployeeEmailDeliveryResult;
}

export function buildFailedScheduledTaskRunArtifacts(input: {
  employeeId: string;
  taskId: string;
  goal: string;
  triggeredAt: Date;
  errorMessage: string;
  triggeredBy?: string | null;
  inputSummary?: string;
  executionSource?: "scheduler" | "manual";
}) {
  const run = createRunRecord({
    employeeId: input.employeeId,
    triggerType: "task_run",
    intentType: "task_execution",
    triggeredBy: input.triggeredBy ?? null,
    inputSummary: input.inputSummary ?? `按调度执行任务：${input.goal}`,
    now: input.triggeredAt,
  });

  const truthState = {
    state: "未完成" as const,
    reason:
      input.executionSource === "manual"
        ? "系统尝试手动执行长期任务，但执行失败。"
        : "系统尝试按调度执行长期任务，但执行失败。",
  };

  const persistedRun = {
    ...run,
    taskId: input.taskId,
    status: "failed" as const,
    truthState: truthState.state,
    draftType: null,
    resultSummary: "长期任务执行失败",
    resultPayload: {
      taskId: input.taskId,
      goal: input.goal,
      triggeredAt: input.triggeredAt.toISOString(),
      executionSource: input.executionSource ?? "scheduler",
      errorMessage: input.errorMessage,
    },
    errorCode: "task_execution_failed",
    errorMessage: input.errorMessage,
    startedAt: input.triggeredAt,
    finishedAt: input.triggeredAt,
  };

  const audits = [
    buildToolInvocationAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      toolKey: "task.execute",
      goal: input.goal,
      createdBy: input.triggeredBy ?? null,
      createdAt: input.triggeredAt,
    }),
    createRunAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      eventType: "execution_failed",
      payload: {
        taskId: input.taskId,
        goal: input.goal,
        executionSource: input.executionSource ?? "scheduler",
        errorMessage: input.errorMessage,
      },
      createdBy: input.triggeredBy ?? null,
      createdAt: input.triggeredAt,
    }),
    createRunAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      eventType: "truth_rendered",
      payload: truthState,
      createdBy: input.triggeredBy ?? null,
      createdAt: input.triggeredAt,
    }),
  ];

  return {
    run: persistedRun,
    audits,
  };
}

export function buildFailedDigitalEmployeeChatRunArtifacts(input: {
  employeeId: string;
  userId: string;
  message: string;
  errorMessage: string;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const run = createRunRecord({
    employeeId: input.employeeId,
    triggerType: "conversation_run",
    intentType: "runtime_execution",
    triggeredBy: input.userId,
    inputSummary: input.message,
    now,
  });

  const truthState = {
    state: "未完成" as const,
    reason: "系统尝试处理本次对话请求，但执行失败。",
  };

  const persistedRun = {
    ...run,
    status: "failed" as const,
    truthState: truthState.state,
    draftType: null,
    resultSummary: "数字员工对话执行失败",
    resultPayload: {
      errorMessage: input.errorMessage,
      executionSource: "conversation",
    },
    errorCode: "runtime_execution_failed",
    errorMessage: input.errorMessage,
    startedAt: now,
    finishedAt: now,
  };

  const audits = [
    createRunAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      eventType: "execution_failed",
      payload: {
        executionSource: "conversation",
        errorMessage: input.errorMessage,
      },
      createdBy: input.userId,
      createdAt: now,
    }),
    createRunAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      eventType: "truth_rendered",
      payload: truthState,
      createdBy: input.userId,
      createdAt: now,
    }),
  ];

  return {
    run: persistedRun,
    audits,
  };
}

function buildNextRunAtForTask(input: {
  status: TaskStatus;
  scheduleType: string;
  scheduleConfig: Record<string, unknown> | null;
  createdAt: Date;
  lastRunAt: Date | null;
  now: Date;
}) {
  return resolveNextTaskRunAt(
    {
      status: input.status,
      scheduleType: input.scheduleType,
      scheduleConfig: input.scheduleConfig,
      createdAt: input.createdAt,
      lastRunAt: input.lastRunAt,
    },
    input.now
  );
}

export function buildPersonaUpdateRunArtifacts(input: {
  employeeId: string;
  userId: string;
  patch: Partial<
    Pick<
      DigitalEmployeePersona,
      "identity" | "responsibilities" | "focusAreas" | "communicationStyle" | "adminRules"
    >
  >;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const run = createRunRecord({
    employeeId: input.employeeId,
    triggerType: "event_run",
    intentType: "identity_update",
    triggeredBy: input.userId,
    inputSummary: "页面更新 Persona",
    now,
  });

  const truthState = {
    state: "已创建" as const,
    reason: "系统已更新数字员工设定。",
  };
  const memory = buildDigitalEmployeeMemoryRecord({
    employeeId: input.employeeId,
    runId: run.id,
    userId: input.userId,
    recommendation: {
      shouldWrite: true,
      memoryType: "observation",
      summary: truthState.reason,
      rationale: "该治理动作会影响后续数字员工行为",
    },
    createdAt: now,
  });

  const persistedRun = {
    ...run,
    status: "completed" as const,
    truthState: truthState.state,
    draftType: "identity_update" as const,
    resultSummary: "数字员工设定已更新",
    resultPayload: {
      patch: input.patch,
    },
    finishedAt: now,
  };

  const audits = [
    buildToolInvocationAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      toolKey: "persona.update",
      createdBy: input.userId,
      createdAt: now,
    }),
    createRunAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      eventType: "persona_updated",
      payload: {
        patch: input.patch,
      },
      createdBy: input.userId,
      createdAt: now,
    }),
    createRunAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      eventType: "truth_rendered",
      payload: truthState,
      createdBy: input.userId,
      createdAt: now,
    }),
    ...(memory
      ? [
          createRunAuditEvent({
            runId: run.id,
            employeeId: input.employeeId,
            eventType: "memory_written",
            payload: {
              memoryId: memory.id,
              memoryType: memory.memoryType,
              summary: memory.summary,
            },
            createdBy: input.userId,
            createdAt: now,
          }),
        ]
      : []),
  ];

  return {
    run: persistedRun,
    audits,
    memory,
  };
}

export function buildFailedPersonaUpdateRunArtifacts(input: {
  employeeId: string;
  userId: string;
  patch: Partial<
    Pick<
      DigitalEmployeePersona,
      "identity" | "responsibilities" | "focusAreas" | "communicationStyle" | "adminRules"
    >
  >;
  errorMessage: string;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const run = createRunRecord({
    employeeId: input.employeeId,
    triggerType: "event_run",
    intentType: "identity_update",
    triggeredBy: input.userId,
    inputSummary: "页面更新 Persona",
    now,
  });

  const truthState = {
    state: "未完成" as const,
    reason: "系统尝试更新数字员工设定，但执行失败。",
  };

  const persistedRun = {
    ...run,
    status: "failed" as const,
    truthState: truthState.state,
    draftType: "identity_update" as const,
    resultSummary: "数字员工设定更新失败",
    resultPayload: {
      patch: input.patch,
      executionSource: "manual_governance",
      errorMessage: input.errorMessage,
    },
    errorCode: "runtime_execution_failed" as const,
    errorMessage: input.errorMessage,
    finishedAt: now,
  };

  const audits = [
    buildToolInvocationAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      toolKey: "persona.update",
      createdBy: input.userId,
      createdAt: now,
    }),
    createRunAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      eventType: "execution_failed",
      payload: {
        executionSource: "manual_governance",
        action: "persona_update",
        errorMessage: input.errorMessage,
      },
      createdBy: input.userId,
      createdAt: now,
    }),
    createRunAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      eventType: "truth_rendered",
      payload: truthState,
      createdBy: input.userId,
      createdAt: now,
    }),
  ];

  return {
    run: persistedRun,
    audits,
  };
}

export function buildFailedTaskScheduleUpdateRunArtifacts(input: {
  employeeId: string;
  taskId: string;
  goal: string;
  schedule: string;
  userId: string;
  errorMessage: string;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const run = createRunRecord({
    employeeId: input.employeeId,
    triggerType: "event_run",
    intentType: "task_create_or_update",
    triggeredBy: input.userId,
    inputSummary: `编辑任务调度：${input.goal}`,
    now,
  });

  const truthState = {
    state: "未完成" as const,
    reason: "系统尝试更新长期任务，但执行失败。",
  };

  const persistedRun = {
    ...run,
    taskId: input.taskId,
    status: "failed" as const,
    truthState: truthState.state,
    draftType: "task_delegation" as const,
    resultSummary: "长期任务更新失败",
    resultPayload: {
      operation: "update",
      taskId: input.taskId,
      schedule: input.schedule,
      executionSource: "manual_governance",
      errorMessage: input.errorMessage,
    },
    errorCode: "runtime_execution_failed" as const,
    errorMessage: input.errorMessage,
    finishedAt: now,
  };

  const audits = [
    buildToolInvocationAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      toolKey: "task.update",
      goal: input.goal,
      createdBy: input.userId,
      createdAt: now,
    }),
    createRunAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      eventType: "execution_failed",
      payload: {
        taskId: input.taskId,
        goal: input.goal,
        executionSource: "manual_governance",
        action: "task_schedule_update",
        errorMessage: input.errorMessage,
      },
      createdBy: input.userId,
      createdAt: now,
    }),
    createRunAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      eventType: "truth_rendered",
      payload: truthState,
      createdBy: input.userId,
      createdAt: now,
    }),
  ];

  return {
    run: persistedRun,
    audits,
  };
}

export function buildFailedTaskStatusUpdateRunArtifacts(input: {
  employeeId: string;
  taskId: string;
  goal: string;
  action: DigitalEmployeeTaskAction;
  userId: string;
  errorMessage: string;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const run = createRunRecord({
    employeeId: input.employeeId,
    triggerType: "event_run",
    intentType: "task_create_or_update",
    triggeredBy: input.userId,
    inputSummary: `更新任务状态：${input.goal}`,
    now,
  });

  const truthState = {
    state: "未完成" as const,
    reason: "系统尝试更新长期任务状态，但执行失败。",
  };

  const persistedRun = {
    ...run,
    taskId: input.taskId,
    status: "failed" as const,
    truthState: truthState.state,
    draftType: "task_delegation" as const,
    resultSummary: "长期任务状态更新失败",
    resultPayload: {
      operation: "status_update",
      taskId: input.taskId,
      action: input.action,
      executionSource: "manual_governance",
      errorMessage: input.errorMessage,
    },
    errorCode: "runtime_execution_failed" as const,
    errorMessage: input.errorMessage,
    finishedAt: now,
  };

  const audits = [
    buildToolInvocationAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      toolKey: "task.update",
      goal: input.goal,
      createdBy: input.userId,
      createdAt: now,
    }),
    createRunAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      eventType: "execution_failed",
      payload: {
        taskId: input.taskId,
        goal: input.goal,
        executionSource: "manual_governance",
        action: "task_status_update",
        errorMessage: input.errorMessage,
      },
      createdBy: input.userId,
      createdAt: now,
    }),
    createRunAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      eventType: "truth_rendered",
      payload: truthState,
      createdBy: input.userId,
      createdAt: now,
    }),
  ];

  return {
    run: persistedRun,
    audits,
  };
}

export function buildEmployeeRenameRunArtifacts(input: {
  employeeId: string;
  previousName: string;
  nextName: string;
  userId: string;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const run = createRunRecord({
    employeeId: input.employeeId,
    triggerType: "event_run",
    intentType: "employee_update",
    triggeredBy: input.userId,
    inputSummary: `更新数字员工名称：${input.previousName}`,
    now,
  });

  const truthState = {
    state: "已创建" as const,
    reason: "系统已更新数字员工名称。",
  };
  const memory = buildDigitalEmployeeMemoryRecord({
    employeeId: input.employeeId,
    runId: run.id,
    userId: input.userId,
    recommendation: {
      shouldWrite: true,
      memoryType: "observation",
      summary: truthState.reason,
      rationale: "该治理动作会影响后续数字员工识别与管理",
    },
    createdAt: now,
  });

  const persistedRun = {
    ...run,
    status: "completed" as const,
    truthState: truthState.state,
    draftType: null,
    resultSummary: "数字员工名称已更新",
    resultPayload: {
      previousName: input.previousName,
      nextName: input.nextName,
    },
    finishedAt: now,
  };

  const audits = [
    createRunAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      eventType: "employee_renamed",
      payload: {
        previousName: input.previousName,
        nextName: input.nextName,
      },
      createdBy: input.userId,
      createdAt: now,
    }),
    createRunAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      eventType: "truth_rendered",
      payload: truthState,
      createdBy: input.userId,
      createdAt: now,
    }),
    ...(memory
      ? [
          createRunAuditEvent({
            runId: run.id,
            employeeId: input.employeeId,
            eventType: "memory_written",
            payload: {
              memoryId: memory.id,
              memoryType: memory.memoryType,
              summary: memory.summary,
              sourceType: memory.sourceType,
            },
            createdBy: input.userId,
            createdAt: now,
          }),
        ]
      : []),
  ];

  return {
    run: persistedRun,
    audits,
    memory,
  };
}

export function buildFailedEmployeeRenameRunArtifacts(input: {
  employeeId: string;
  previousName: string;
  nextName: string;
  userId: string;
  errorMessage: string;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const run = createRunRecord({
    employeeId: input.employeeId,
    triggerType: "event_run",
    intentType: "employee_update",
    triggeredBy: input.userId,
    inputSummary: `更新数字员工名称：${input.previousName}`,
    now,
  });

  const truthState = {
    state: "未完成" as const,
    reason: "系统尝试更新数字员工名称，但执行失败。",
  };

  const persistedRun = {
    ...run,
    status: "failed" as const,
    truthState: truthState.state,
    draftType: null,
    resultSummary: "数字员工名称更新失败",
    resultPayload: {
      previousName: input.previousName,
      nextName: input.nextName,
      executionSource: "manual_governance",
      errorMessage: input.errorMessage,
    },
    errorCode: "runtime_execution_failed" as const,
    errorMessage: input.errorMessage,
    finishedAt: now,
  };

  const audits = [
    createRunAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      eventType: "execution_failed",
      payload: {
        executionSource: "manual_governance",
        action: "employee_rename",
        errorMessage: input.errorMessage,
      },
      createdBy: input.userId,
      createdAt: now,
    }),
    createRunAuditEvent({
      runId: run.id,
      employeeId: input.employeeId,
      eventType: "truth_rendered",
      payload: truthState,
      createdBy: input.userId,
      createdAt: now,
    }),
  ];

  return {
    run: persistedRun,
    audits,
  };
}

async function getBoundOrgMembership(userId: string) {
  const [membership] = await db
    .select({
      orgId: orgMembers.orgId,
      role: orgMembers.role,
    })
    .from(orgMembers)
    .where(eq(orgMembers.userId, userId))
    .limit(1);

  return membership ?? null;
}

export async function canCreateDigitalEmployee(userId: string) {
  const membership = await getBoundOrgMembership(userId);
  if (!membership) {
    return {
      allowed: false,
      orgId: null,
    };
  }

  return {
    allowed: membership.role === "owner",
    orgId: membership.orgId,
  };
}

export async function createDigitalEmployee(input: {
  userId: string;
  name: string;
}) {
  const ability = await canCreateDigitalEmployee(input.userId);
  if (!ability.allowed || !ability.orgId) {
    throw createDigitalEmployeeError("forbidden", "Forbidden");
  }

  const normalized = normalizeCreateDigitalEmployeeInput({ name: input.name });
  const employeeId = crypto.randomUUID();
  const personaId = crypto.randomUUID();
  const adminId = crypto.randomUUID();

  await db.transaction(async (tx) => {
    await tx.insert(digitalEmployees).values({
      id: employeeId,
      orgId: ability.orgId,
      name: normalized.name,
      status: "active",
      createdBy: input.userId,
    });

    await tx.insert(digitalEmployeePersonas).values({
      id: personaId,
      employeeId,
      version: 1,
      identity: normalized.persona.identity,
      responsibilities: normalized.persona.responsibilities,
      focusAreas: normalized.persona.focusAreas,
      communicationStyle: normalized.persona.communicationStyle,
      adminRules: normalized.persona.adminRules,
      memoryPreferences: normalized.persona.memoryPreferences,
      isCurrent: true,
      createdBy: input.userId,
    });

    await tx.insert(digitalEmployeeAdmins).values({
      id: adminId,
      employeeId,
      userId: input.userId,
      capabilities: [
        "persona_manage",
        "task_manage",
        "tool_manage",
        "memory_manage",
        "use",
      ] satisfies DigitalEmployeeAdminCapability[],
      createdBy: input.userId,
    });
  });

  return employeeId;
}

export async function listVisibleDigitalEmployees(userId: string) {
  const membership = await getBoundOrgMembership(userId);
  if (!membership) {
    return [];
  }

  const rows = await db
    .select({
      employeeId: digitalEmployees.id,
      employeeName: digitalEmployees.name,
      employeeStatus: digitalEmployees.status,
      employeeCreatedAt: digitalEmployees.createdAt,
      employeeUpdatedAt: digitalEmployees.updatedAt,
      employeeCreatedBy: digitalEmployees.createdBy,
      personaId: digitalEmployeePersonas.id,
      personaVersion: digitalEmployeePersonas.version,
      personaIdentity: digitalEmployeePersonas.identity,
      personaResponsibilities: digitalEmployeePersonas.responsibilities,
      personaFocusAreas: digitalEmployeePersonas.focusAreas,
      personaCommunicationStyle: digitalEmployeePersonas.communicationStyle,
      personaAdminRules: digitalEmployeePersonas.adminRules,
      personaMemoryPreferences: digitalEmployeePersonas.memoryPreferences,
      personaCreatedAt: digitalEmployeePersonas.createdAt,
      personaCreatedBy: digitalEmployeePersonas.createdBy,
      adminUserId: digitalEmployeeAdmins.userId,
    })
    .from(digitalEmployees)
    .innerJoin(
      digitalEmployeePersonas,
      and(
        eq(digitalEmployeePersonas.employeeId, digitalEmployees.id),
        eq(digitalEmployeePersonas.isCurrent, true)
      )
    )
    .leftJoin(
      digitalEmployeeAdmins,
      and(
        eq(digitalEmployeeAdmins.employeeId, digitalEmployees.id),
        eq(digitalEmployeeAdmins.userId, userId)
      )
    )
    .where(eq(digitalEmployees.orgId, membership.orgId))
    .orderBy(desc(digitalEmployees.createdAt));

  return rows.map((row) =>
    buildDigitalEmployeeDirectoryItem({
      employee: {
        id: row.employeeId,
        orgId: membership.orgId,
        name: row.employeeName,
        status: row.employeeStatus as DigitalEmployeeStatus,
        createdBy: row.employeeCreatedBy,
        createdAt: row.employeeCreatedAt,
        updatedAt: row.employeeUpdatedAt,
      },
      persona: {
        id: row.personaId,
        employeeId: row.employeeId,
        version: row.personaVersion,
        identity: row.personaIdentity,
        responsibilities: coerceJsonStringArray(row.personaResponsibilities),
        focusAreas: coerceJsonStringArray(row.personaFocusAreas),
        communicationStyle: coerceJsonRecord(row.personaCommunicationStyle),
        adminRules: coerceJsonRecord(row.personaAdminRules),
        memoryPreferences: coerceJsonRecord(row.personaMemoryPreferences),
        isCurrent: true,
        createdBy: row.personaCreatedBy,
        createdAt: row.personaCreatedAt,
      },
      isAdmin: Boolean(row.adminUserId),
    })
  );
}

export async function getDigitalEmployeeDetail(userId: string, employeeId: string) {
  const membership = await getBoundOrgMembership(userId);
  if (!membership) return null;

  const [row] = await db
    .select({
      employeeId: digitalEmployees.id,
      employeeOrgId: digitalEmployees.orgId,
      employeeName: digitalEmployees.name,
      employeeStatus: digitalEmployees.status,
      employeeCreatedBy: digitalEmployees.createdBy,
      employeeCreatedAt: digitalEmployees.createdAt,
      employeeUpdatedAt: digitalEmployees.updatedAt,
      personaId: digitalEmployeePersonas.id,
      personaVersion: digitalEmployeePersonas.version,
      personaIdentity: digitalEmployeePersonas.identity,
      personaResponsibilities: digitalEmployeePersonas.responsibilities,
      personaFocusAreas: digitalEmployeePersonas.focusAreas,
      personaCommunicationStyle: digitalEmployeePersonas.communicationStyle,
      personaAdminRules: digitalEmployeePersonas.adminRules,
      personaMemoryPreferences: digitalEmployeePersonas.memoryPreferences,
      personaCreatedAt: digitalEmployeePersonas.createdAt,
      personaCreatedBy: digitalEmployeePersonas.createdBy,
      adminUserId: digitalEmployeeAdmins.userId,
      adminCapabilities: digitalEmployeeAdmins.capabilities,
      creatorName: user.name,
    })
    .from(digitalEmployees)
    .innerJoin(
      digitalEmployeePersonas,
      and(
        eq(digitalEmployeePersonas.employeeId, digitalEmployees.id),
        eq(digitalEmployeePersonas.isCurrent, true)
      )
    )
    .leftJoin(
      digitalEmployeeAdmins,
      and(
        eq(digitalEmployeeAdmins.employeeId, digitalEmployees.id),
        eq(digitalEmployeeAdmins.userId, userId)
      )
    )
    .leftJoin(user, eq(user.id, digitalEmployees.createdBy))
    .where(
      and(
        eq(digitalEmployees.id, employeeId),
        eq(digitalEmployees.orgId, membership.orgId)
      )
    )
    .limit(1);

  if (!row) return null;

  return {
    employee: {
      id: row.employeeId,
      orgId: row.employeeOrgId,
      name: row.employeeName,
      status: row.employeeStatus as DigitalEmployeeStatus,
      createdBy: row.employeeCreatedBy,
      createdAt: row.employeeCreatedAt,
      updatedAt: row.employeeUpdatedAt,
    } satisfies DigitalEmployee,
    persona: {
      id: row.personaId,
      employeeId: row.employeeId,
      version: row.personaVersion,
      identity: row.personaIdentity,
      responsibilities: coerceJsonStringArray(row.personaResponsibilities),
      focusAreas: coerceJsonStringArray(row.personaFocusAreas),
      communicationStyle: coerceJsonRecord(row.personaCommunicationStyle),
      adminRules: coerceJsonRecord(row.personaAdminRules),
      memoryPreferences: coerceJsonRecord(row.personaMemoryPreferences),
      isCurrent: true,
      createdBy: row.personaCreatedBy,
      createdAt: row.personaCreatedAt,
    } satisfies DigitalEmployeePersona,
    viewer: {
      isAdmin: Boolean(row.adminUserId),
      canManageIntegrations:
        membership.role === "owner" || membership.role === "admin",
      capabilities:
        (row.adminCapabilities as DigitalEmployeeAdminCapability[] | null) ?? [
          "use",
        ],
    },
    creatorName: row.creatorName ?? "未知",
  };
}

export async function listDigitalEmployeeTasks(userId: string, employeeId: string) {
  const detail = await getDigitalEmployeeDetail(userId, employeeId);
  if (!detail) return null;

  const taskRows = await db
    .select()
    .from(digitalEmployeeTasks)
    .where(eq(digitalEmployeeTasks.employeeId, employeeId))
    .orderBy(desc(digitalEmployeeTasks.createdAt));
  const taskIds = taskRows.map((task) => task.id);
  const relatedRuns =
    taskIds.length > 0
      ? await db
          .select({
            id: digitalEmployeeRuns.id,
            taskId: digitalEmployeeRuns.taskId,
            resultSummary: digitalEmployeeRuns.resultSummary,
            resultPayload: digitalEmployeeRuns.resultPayload,
            errorMessage: digitalEmployeeRuns.errorMessage,
            triggerType: digitalEmployeeRuns.triggerType,
            createdAt: digitalEmployeeRuns.createdAt,
          })
          .from(digitalEmployeeRuns)
          .where(inArray(digitalEmployeeRuns.taskId, taskIds))
          .orderBy(desc(digitalEmployeeRuns.createdAt))
      : [];
  const latestRunByTaskId = new Map<
    string,
    {
      id: string;
      resultSummary: string | null;
      resultPayload: Record<string, unknown> | null;
      errorMessage: string | null;
      triggerType: string | null;
    }
  >();

  for (const run of relatedRuns) {
    if (run.taskId && !latestRunByTaskId.has(run.taskId)) {
      latestRunByTaskId.set(run.taskId, {
        id: run.id,
        resultSummary: run.resultSummary,
        resultPayload: coerceJsonRecord(run.resultPayload),
        errorMessage: run.errorMessage,
        triggerType: run.triggerType,
      });
    }
  }

  const tasks = taskRows.map((task) => ({
    ...task,
    latestRunId: latestRunByTaskId.get(task.id)?.id ?? null,
    latestRunSummary: latestRunByTaskId.get(task.id)?.resultSummary ?? null,
    latestRunResultPayload: latestRunByTaskId.get(task.id)?.resultPayload ?? null,
    latestRunError: latestRunByTaskId.get(task.id)?.errorMessage ?? null,
    latestRunTriggerType: latestRunByTaskId.get(task.id)?.triggerType ?? null,
    targetAudience: coerceJsonStringArray(task.targetAudience),
    scheduleConfig: coerceJsonRecord(task.scheduleConfig),
    contentScope: coerceJsonStringArray(task.contentScope),
    toolRequirements: coerceJsonStringArray(task.toolRequirements),
  }));

  return {
    viewer: detail.viewer,
    tasks,
  };
}

export async function listDigitalEmployeeRuns(userId: string, employeeId: string) {
  const detail = await getDigitalEmployeeDetail(userId, employeeId);
  if (!detail) return null;

  const runRows = await db
    .select()
    .from(digitalEmployeeRuns)
    .where(eq(digitalEmployeeRuns.employeeId, employeeId))
    .orderBy(desc(digitalEmployeeRuns.createdAt));

  const runIds = runRows.map((run) => run.id);
  const taskIds = Array.from(
    new Set(
      runRows
        .map((run) => run.taskId)
        .filter((taskId): taskId is string => Boolean(taskId))
    )
  );
  const auditRows =
    runIds.length > 0
      ? await db
          .select()
          .from(digitalEmployeeRunAudits)
          .where(eq(digitalEmployeeRunAudits.employeeId, employeeId))
          .orderBy(desc(digitalEmployeeRunAudits.createdAt))
      : [];
  const relatedTasks =
    taskIds.length > 0
      ? await db
          .select({
            id: digitalEmployeeTasks.id,
            goal: digitalEmployeeTasks.goal,
          })
          .from(digitalEmployeeTasks)
          .where(inArray(digitalEmployeeTasks.id, taskIds))
      : [];
  const taskGoalById = new Map(relatedTasks.map((task) => [task.id, task.goal]));

  const auditsByRunId = new Map<string, typeof auditRows>();
  for (const audit of auditRows) {
    const existing = auditsByRunId.get(audit.runId) ?? [];
    existing.push(audit);
    auditsByRunId.set(audit.runId, existing);
  }

  const runs = runRows.map((run) => ({
    ...run,
    taskGoal: run.taskId ? taskGoalById.get(run.taskId) ?? null : null,
    resultPayload: coerceJsonRecord(run.resultPayload),
    audits: (auditsByRunId.get(run.id) ?? []).map((audit) => ({
      ...audit,
      payload: coerceJsonRecord(audit.payload),
    })),
  }));

  return {
    viewer: detail.viewer,
    runs,
  };
}

export async function updateDigitalEmployeeDetail(input: {
  userId: string;
  employeeId: string;
  name?: string;
  personaPatch?: Partial<
    Pick<
      DigitalEmployeePersona,
      "identity" | "responsibilities" | "focusAreas" | "communicationStyle" | "adminRules"
    >
  >;
}) {
  const detail = await getDigitalEmployeeDetail(input.userId, input.employeeId);
  if (!detail || !detail.viewer.isAdmin) {
    throw createDigitalEmployeeError("forbidden", "Forbidden");
  }

  const trimmedName = input.name?.trim();
  const shouldRename =
    typeof trimmedName === "string" &&
    trimmedName.length > 0 &&
    trimmedName !== detail.employee.name;
  const hasPersonaPatch = input.personaPatch && Object.keys(input.personaPatch).length > 0;
  try {
    await db.transaction(async (tx) => {
      if (shouldRename && trimmedName) {
        await tx
          .update(digitalEmployees)
          .set({
            name: trimmedName,
            updatedAt: new Date(),
          })
          .where(eq(digitalEmployees.id, input.employeeId));

        const artifacts = buildEmployeeRenameRunArtifacts({
          employeeId: input.employeeId,
          previousName: detail.employee.name,
          nextName: trimmedName,
          userId: input.userId,
        });

        await tx.insert(digitalEmployeeRuns).values(artifacts.run);
        if (artifacts.memory) {
          await tx.insert(digitalEmployeeMemories).values(artifacts.memory);
        }
        await tx.insert(digitalEmployeeRunAudits).values(artifacts.audits);
      }

      if (hasPersonaPatch) {
        await tx
          .update(digitalEmployeePersonas)
          .set({
            isCurrent: false,
          })
          .where(
            and(
              eq(digitalEmployeePersonas.employeeId, input.employeeId),
              eq(digitalEmployeePersonas.isCurrent, true)
            )
          );

        await tx.insert(digitalEmployeePersonas).values({
          id: crypto.randomUUID(),
          employeeId: input.employeeId,
          version: detail.persona.version + 1,
          identity: input.personaPatch?.identity ?? detail.persona.identity,
          responsibilities:
            input.personaPatch?.responsibilities ?? detail.persona.responsibilities,
          focusAreas: input.personaPatch?.focusAreas ?? detail.persona.focusAreas,
          communicationStyle:
            input.personaPatch?.communicationStyle ?? detail.persona.communicationStyle,
          adminRules: input.personaPatch?.adminRules ?? detail.persona.adminRules,
          memoryPreferences: detail.persona.memoryPreferences,
          isCurrent: true,
          createdBy: input.userId,
        });

        const artifacts = buildPersonaUpdateRunArtifacts({
          employeeId: input.employeeId,
          userId: input.userId,
          patch: input.personaPatch ?? {},
        });

        await tx.insert(digitalEmployeeRuns).values(artifacts.run);
        if (artifacts.memory) {
          await tx.insert(digitalEmployeeMemories).values(artifacts.memory);
        }
        await tx.insert(digitalEmployeeRunAudits).values(artifacts.audits);
      }
    });
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown digital employee governance error";
    const failedRunArtifacts: Array<{
      run: typeof digitalEmployeeRuns.$inferInsert;
      audits: typeof digitalEmployeeRunAudits.$inferInsert[];
    }> = [];

    if (shouldRename && trimmedName) {
      logDigitalEmployeeRuntimeError({
        logContext: `rename governance failed for ${input.employeeId}`,
        employeeId: input.employeeId,
        triggerType: "event_run",
        errorCode: "runtime_execution_failed",
        errorMessage,
        error,
      });
      failedRunArtifacts.push(
        buildFailedEmployeeRenameRunArtifacts({
          employeeId: input.employeeId,
          previousName: detail.employee.name,
          nextName: trimmedName,
          userId: input.userId,
          errorMessage,
        })
      );
    }

    if (hasPersonaPatch) {
      logDigitalEmployeeRuntimeError({
        logContext: `persona governance failed for ${input.employeeId}`,
        employeeId: input.employeeId,
        triggerType: "event_run",
        errorCode: "runtime_execution_failed",
        errorMessage,
        error,
      });
      failedRunArtifacts.push(
        buildFailedPersonaUpdateRunArtifacts({
          employeeId: input.employeeId,
          userId: input.userId,
          patch: input.personaPatch ?? {},
          errorMessage,
        })
      );
    }

    if (failedRunArtifacts.length > 0) {
      await persistDigitalEmployeeFailureArtifactsOrThrow({
        code: "runtime_execution_failed",
        message: errorMessage,
        logContext: `detail governance failure for ${input.employeeId}`,
        artifacts: failedRunArtifacts,
      });
    }

    throw createDigitalEmployeeError("runtime_execution_failed", errorMessage, {
      runId: null,
    });
  }

  return getDigitalEmployeeDetail(input.userId, input.employeeId);
}

export async function createDigitalEmployeeTask(input: {
  userId: string;
  employeeId: string;
  goal: string;
  scheduleType?: string;
  scheduleConfig?: Record<string, unknown> | null;
  targetAudience?: string[];
  deliveryChannel?: string;
  contentScope?: string[];
  toolRequirements?: string[];
}) {
  const detail = await getDigitalEmployeeDetail(input.userId, input.employeeId);
  if (!detail || !detail.viewer.isAdmin) {
    throw createDigitalEmployeeError("forbidden", "Forbidden");
  }

  const id = crypto.randomUUID();
  const now = new Date();
  const nextRunAt = buildNextRunAtForTask({
    status: "draft",
    scheduleType: input.scheduleType ?? "daily",
    scheduleConfig: input.scheduleConfig ?? null,
    createdAt: now,
    lastRunAt: null,
    now,
  });
  const normalizedTask = {
    taskType: "scheduled_insight_report",
    goal: input.goal,
    scheduleType: input.scheduleType ?? "daily",
    scheduleConfig: input.scheduleConfig ?? null,
    targetAudience: input.targetAudience ?? ["boss"],
    deliveryChannel: input.deliveryChannel ?? "email",
    contentScope: input.contentScope ?? ["org_summary"],
    toolRequirements: input.toolRequirements ?? ["email.send"],
  };

  try {
    await db.transaction(async (tx) => {
      await tx.insert(digitalEmployeeTasks).values({
        id,
        employeeId: input.employeeId,
        status: "draft",
        taskType: normalizedTask.taskType,
        goal: normalizedTask.goal,
        scheduleType: normalizedTask.scheduleType,
        scheduleConfig: normalizedTask.scheduleConfig,
        targetAudience: normalizedTask.targetAudience,
        deliveryChannel: normalizedTask.deliveryChannel,
        contentScope: normalizedTask.contentScope,
        toolRequirements: normalizedTask.toolRequirements,
        nextRunAt,
        createdBy: input.userId,
        updatedBy: input.userId,
      });

      const artifacts = buildDirectTaskCreationRunArtifacts({
        employeeId: input.employeeId,
        taskId: id,
        goal: normalizedTask.goal,
        userId: input.userId,
        schedule:
          typeof normalizedTask.scheduleConfig?.expression === "string"
            ? normalizedTask.scheduleConfig.expression
            : null,
        targetAudience: normalizedTask.targetAudience,
        deliveryChannel: normalizedTask.deliveryChannel,
        now,
      });

      await tx.insert(digitalEmployeeRuns).values(artifacts.run);
      if (artifacts.memory) {
        await tx.insert(digitalEmployeeMemories).values(artifacts.memory);
      }
      await tx.insert(digitalEmployeeRunAudits).values(artifacts.audits);
    });
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown task creation governance error";
    logDigitalEmployeeRuntimeError({
      logContext: `direct task creation failed for ${input.employeeId}`,
      employeeId: input.employeeId,
      taskId: id,
      triggerType: "event_run",
      errorCode: "runtime_execution_failed",
      errorMessage,
      error,
    });

    const failedArtifacts = buildFailedDirectTaskCreationRunArtifacts({
      employeeId: input.employeeId,
      taskId: id,
      goal: normalizedTask.goal,
      userId: input.userId,
      errorMessage,
      now,
    });

    await persistDigitalEmployeeFailureArtifactsOrThrow({
      code: "runtime_execution_failed",
      message: errorMessage,
      logContext: `direct task creation failure for ${input.employeeId}`,
      artifacts: failedArtifacts,
    });
  }

  return id;
}

export async function updateDigitalEmployeeTaskStatus(input: {
  userId: string;
  employeeId: string;
  taskId: string;
  action: DigitalEmployeeTaskAction;
}) {
  const detail = await getDigitalEmployeeDetail(input.userId, input.employeeId);
  if (!detail || !detail.viewer.capabilities.includes("task_manage")) {
    throw createDigitalEmployeeError("forbidden", "Forbidden");
  }

  const [task] = await db
    .select()
    .from(digitalEmployeeTasks)
    .where(
      and(
        eq(digitalEmployeeTasks.id, input.taskId),
        eq(digitalEmployeeTasks.employeeId, input.employeeId)
      )
    )
    .limit(1);

  if (!task) {
    throw createDigitalEmployeeError("not_found", "Not found");
  }

  const nextStatus = resolveTaskStatusForAction(task.status as TaskStatus, input.action);
  const now = new Date();
  const nextRunAt =
    nextStatus === "active"
      ? buildNextRunAtForTask({
          status: nextStatus,
          scheduleType: task.scheduleType,
          scheduleConfig: coerceJsonRecord(task.scheduleConfig),
          createdAt: task.createdAt,
          lastRunAt: task.lastRunAt,
          now,
        })
      : null;
  try {
    await db.transaction(async (tx) => {
      await tx
        .update(digitalEmployeeTasks)
        .set({
          status: nextStatus,
          nextRunAt,
          updatedBy: input.userId,
          updatedAt: now,
        })
        .where(eq(digitalEmployeeTasks.id, input.taskId));

      const artifacts = buildTaskStatusUpdateRunArtifacts({
        employeeId: input.employeeId,
        taskId: input.taskId,
        goal: task.goal,
        action: input.action,
        nextStatus,
        userId: input.userId,
      });

      await tx.insert(digitalEmployeeRuns).values(artifacts.run);
      if (artifacts.memory) {
        await tx.insert(digitalEmployeeMemories).values(artifacts.memory);
      }
      await tx.insert(digitalEmployeeRunAudits).values(artifacts.audits);
    });
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown task status governance error";
    logDigitalEmployeeRuntimeError({
      logContext: `task status governance failed for ${input.taskId}`,
      employeeId: input.employeeId,
      taskId: input.taskId,
      triggerType: "event_run",
      errorCode: "runtime_execution_failed",
      errorMessage,
      error,
    });

    const failedArtifacts = buildFailedTaskStatusUpdateRunArtifacts({
      employeeId: input.employeeId,
      taskId: input.taskId,
      goal: task.goal,
      action: input.action,
      userId: input.userId,
      errorMessage,
    });

    await persistDigitalEmployeeFailureArtifactsOrThrow({
      code: "runtime_execution_failed",
      message: errorMessage,
      logContext: `task status governance failure for ${input.taskId}`,
      artifacts: failedArtifacts,
    });
  }

  return {
    id: input.taskId,
    status: nextStatus,
  };
}

export async function updateDigitalEmployeeTaskSchedule(input: {
  userId: string;
  employeeId: string;
  taskId: string;
  schedule: string;
}) {
  const detail = await getDigitalEmployeeDetail(input.userId, input.employeeId);
  if (!detail || !detail.viewer.capabilities.includes("task_manage")) {
    throw createDigitalEmployeeError("forbidden", "Forbidden");
  }

  const [task] = await db
    .select()
    .from(digitalEmployeeTasks)
    .where(
      and(
        eq(digitalEmployeeTasks.id, input.taskId),
        eq(digitalEmployeeTasks.employeeId, input.employeeId)
      )
    )
    .limit(1);

  if (!task) {
    throw createDigitalEmployeeError("not_found", "Not found");
  }

  if (task.status === "archived" || task.status === "completed") {
    throw createDigitalEmployeeError(
      "task_schedule_edit_forbidden",
      "Task schedule cannot be edited"
    );
  }

  const schedulePatch = normalizeTaskScheduleExpression(input.schedule);
  const now = new Date();
  const nextRunAt = buildNextRunAtForTask({
    status: task.status as TaskStatus,
    scheduleType: schedulePatch.scheduleType,
    scheduleConfig: schedulePatch.scheduleConfig,
    createdAt: task.createdAt,
    lastRunAt: task.lastRunAt,
    now,
  });

  try {
    await db.transaction(async (tx) => {
      await tx
        .update(digitalEmployeeTasks)
        .set({
          scheduleType: schedulePatch.scheduleType,
          scheduleConfig: schedulePatch.scheduleConfig,
          nextRunAt,
          updatedBy: input.userId,
          updatedAt: now,
        })
        .where(eq(digitalEmployeeTasks.id, input.taskId));

      const artifacts = buildTaskScheduleUpdateRunArtifacts({
        employeeId: input.employeeId,
        taskId: input.taskId,
        goal: task.goal,
        schedule: input.schedule.trim(),
        userId: input.userId,
      });

      await tx.insert(digitalEmployeeRuns).values(artifacts.run);
      if (artifacts.memory) {
        await tx.insert(digitalEmployeeMemories).values(artifacts.memory);
      }
      await tx.insert(digitalEmployeeRunAudits).values(artifacts.audits);
    });
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown task schedule governance error";
    logDigitalEmployeeRuntimeError({
      logContext: `task schedule governance failed for ${input.taskId}`,
      employeeId: input.employeeId,
      taskId: input.taskId,
      triggerType: "event_run",
      errorCode: "runtime_execution_failed",
      errorMessage,
      error,
    });

    const failedArtifacts = buildFailedTaskScheduleUpdateRunArtifacts({
      employeeId: input.employeeId,
      taskId: input.taskId,
      goal: task.goal,
      schedule: input.schedule.trim(),
      userId: input.userId,
      errorMessage,
    });

    await persistDigitalEmployeeFailureArtifactsOrThrow({
      code: "runtime_execution_failed",
      message: errorMessage,
      logContext: `task schedule governance failure for ${input.taskId}`,
      artifacts: failedArtifacts,
    });
  }

  return {
    id: input.taskId,
    scheduleType: schedulePatch.scheduleType,
    scheduleConfig: schedulePatch.scheduleConfig,
    nextRunAt,
  };
}

export async function executeDueDigitalEmployeeTasks(now = new Date()) {
  const rows = await db
    .select({
      taskId: digitalEmployeeTasks.id,
      employeeId: digitalEmployeeTasks.employeeId,
      status: digitalEmployeeTasks.status,
      taskType: digitalEmployeeTasks.taskType,
      goal: digitalEmployeeTasks.goal,
      targetAudience: digitalEmployeeTasks.targetAudience,
      deliveryChannel: digitalEmployeeTasks.deliveryChannel,
      toolRequirements: digitalEmployeeTasks.toolRequirements,
      scheduleType: digitalEmployeeTasks.scheduleType,
      scheduleConfig: digitalEmployeeTasks.scheduleConfig,
      nextRunAt: digitalEmployeeTasks.nextRunAt,
      lastRunAt: digitalEmployeeTasks.lastRunAt,
      createdAt: digitalEmployeeTasks.createdAt,
      employeeStatus: digitalEmployees.status,
    })
    .from(digitalEmployeeTasks)
    .innerJoin(digitalEmployees, eq(digitalEmployees.id, digitalEmployeeTasks.employeeId))
    .where(
      and(
        eq(digitalEmployeeTasks.status, "active"),
        eq(digitalEmployees.status, "active"),
        lte(digitalEmployeeTasks.nextRunAt, now)
      )
    )
    .orderBy(digitalEmployeeTasks.nextRunAt);

  const results: Array<{
    taskId: string;
    employeeId: string;
    runId: string | null;
    nextRunAt: string | null;
    status: TaskStatus;
    executionStatus: "completed" | "failed";
  }> = [];

  for (const row of rows) {
    try {
      const scheduleConfig = coerceJsonRecord(row.scheduleConfig);
      const successOutcome = resolveSuccessfulTaskExecutionOutcome({
        currentStatus: row.status as TaskStatus,
        scheduleType: row.scheduleType,
        scheduleConfig,
        createdAt: row.createdAt,
        executedAt: now,
      });
      const delivery = await maybeDeliverDigitalEmployeeTaskEmail({
        employeeId: row.employeeId,
        taskId: row.taskId,
        goal: row.goal,
        targetAudience: coerceJsonStringArray(row.targetAudience),
        deliveryChannel: row.deliveryChannel,
        toolRequirements: coerceJsonStringArray(row.toolRequirements),
        triggeredBy: null,
        triggeredAt: now,
        executionSource: "scheduler",
      });

      const artifacts = buildScheduledTaskRunArtifacts({
        employeeId: row.employeeId,
        taskId: row.taskId,
        goal: row.goal,
        triggeredAt: now,
        delivery,
      });

      await db.transaction(async (tx) => {
        await tx.insert(digitalEmployeeRuns).values(artifacts.run);
        if (artifacts.memory) {
          await tx.insert(digitalEmployeeMemories).values(artifacts.memory);
        }
        await tx.insert(digitalEmployeeRunAudits).values(artifacts.audits);
        await tx.insert(digitalEmployeeChatMessages).values(
          buildDigitalEmployeeBackgroundEventMessage({
            employeeId: row.employeeId,
            runId: artifacts.run.id,
            title: "长期任务已执行",
            content: artifacts.run.resultSummary ?? "系统已按调度执行长期任务。",
            details: [`任务：${row.goal}`],
          })
        );
        await tx
          .update(digitalEmployeeTasks)
          .set({
            status: successOutcome.status,
            lastRunAt: now,
            lastRunStatus: "completed",
            nextRunAt: successOutcome.nextRunAt,
            updatedAt: now,
          })
          .where(eq(digitalEmployeeTasks.id, row.taskId));
      });

      results.push({
        taskId: row.taskId,
        employeeId: row.employeeId,
        runId: artifacts.run.id,
        nextRunAt: successOutcome.nextRunAt?.toISOString() ?? null,
        status: successOutcome.status,
        executionStatus: "completed",
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown task execution error";
      const failedOutcome = resolveFailedTaskExecutionOutcome({
        currentStatus: row.status as TaskStatus,
        scheduleType: row.scheduleType,
        scheduleConfig: coerceJsonRecord(row.scheduleConfig),
        createdAt: row.createdAt,
        failedAt: now,
      });
      logDigitalEmployeeRuntimeError({
        logContext: `scheduled task execution failed for ${row.taskId}`,
        employeeId: row.employeeId,
        taskId: row.taskId,
        triggerType: "task_run",
        errorCode: "task_execution_failed",
        errorMessage,
        error,
      });

      const failedArtifacts = buildFailedScheduledTaskRunArtifacts({
        employeeId: row.employeeId,
        taskId: row.taskId,
        goal: row.goal,
        triggeredAt: now,
        errorMessage,
      });

      const persistedFailureRunId = (await persistDigitalEmployeeFailureArtifacts({
        logContext: `scheduler failure for ${row.taskId}`,
        artifacts: failedArtifacts,
        dbClient: {
          transaction: (callback) =>
            db.transaction((tx) => callback(createFailurePersistenceTx(tx as never))),
        },
        afterPersist: async (tx) => {
          await tx.insert(digitalEmployeeChatMessages).values(
            buildDigitalEmployeeBackgroundEventMessage({
              employeeId: row.employeeId,
              runId: failedArtifacts.run.id,
              title: "长期任务执行失败",
              content: failedArtifacts.run.errorMessage ?? "系统尝试按调度执行长期任务，但执行失败。",
              details: [`任务：${row.goal}`],
              emphasis: "danger",
            })
          );
          await tx
            .update?.(digitalEmployeeTasks)
            .set({
              status: failedOutcome.status,
              lastRunAt: now,
              lastRunStatus: "failed",
              nextRunAt: failedOutcome.nextRunAt,
              updatedAt: now,
            })
            .where(eq(digitalEmployeeTasks.id, row.taskId));
        },
      }))
        ? failedArtifacts.run.id
        : null;

      results.push({
        taskId: row.taskId,
        employeeId: row.employeeId,
        runId: persistedFailureRunId,
        nextRunAt: failedOutcome.nextRunAt?.toISOString() ?? null,
        status: failedOutcome.status,
        executionStatus: "failed",
      });
    }
  }

  return results;
}

export async function runDigitalEmployeeTaskNow(input: {
  userId: string;
  employeeId: string;
  taskId: string;
  now?: Date;
}) {
  const detail = await getDigitalEmployeeDetail(input.userId, input.employeeId);
  if (!detail || !detail.viewer.isAdmin) {
    throw createDigitalEmployeeError("forbidden", "Forbidden");
  }

  const [task] = await db
    .select()
    .from(digitalEmployeeTasks)
    .where(
      and(
        eq(digitalEmployeeTasks.id, input.taskId),
        eq(digitalEmployeeTasks.employeeId, input.employeeId)
      )
    )
    .limit(1);

  if (!task) {
    throw createDigitalEmployeeError("not_found", "Not found");
  }

  if (task.status === "archived") {
    throw createDigitalEmployeeError(
      "task_archived_manual_run_forbidden",
      "Archived task cannot be run manually"
    );
  }

  const now = input.now ?? new Date();
  const scheduleConfig = coerceJsonRecord(task.scheduleConfig);
  const successOutcome = resolveSuccessfulTaskExecutionOutcome({
    currentStatus: task.status as TaskStatus,
    scheduleType: task.scheduleType,
    scheduleConfig,
    createdAt: task.createdAt,
    executedAt: now,
  });

  try {
    const delivery = await maybeDeliverDigitalEmployeeTaskEmail({
      employeeId: input.employeeId,
      taskId: input.taskId,
      goal: task.goal,
      targetAudience: coerceJsonStringArray(task.targetAudience),
      deliveryChannel: task.deliveryChannel,
      toolRequirements: coerceJsonStringArray(task.toolRequirements),
      triggeredBy: input.userId,
      triggeredAt: now,
      executionSource: "manual",
    });

    const artifacts = buildScheduledTaskRunArtifacts({
      employeeId: input.employeeId,
      taskId: input.taskId,
      goal: task.goal,
      triggeredAt: now,
      triggeredBy: input.userId,
      inputSummary: `手动执行任务：${task.goal}`,
      resultSummary: delivery ? undefined : "长期任务已手动执行",
      truthReason: delivery ? undefined : "系统已手动执行长期任务。",
      executionSource: "manual",
      delivery,
    });

    await db.transaction(async (tx) => {
      await tx.insert(digitalEmployeeRuns).values(artifacts.run);
      if (artifacts.memory) {
        await tx.insert(digitalEmployeeMemories).values(artifacts.memory);
      }
      await tx.insert(digitalEmployeeRunAudits).values(artifacts.audits);
      await tx.insert(digitalEmployeeChatMessages).values(
        buildDigitalEmployeeBackgroundEventMessage({
          employeeId: input.employeeId,
          runId: artifacts.run.id,
          title: "长期任务已执行",
          content: artifacts.run.resultSummary ?? "系统已手动执行长期任务。",
          details: [`任务：${task.goal}`],
        })
      );
        await tx
          .update(digitalEmployeeTasks)
          .set({
            status: successOutcome.status,
            lastRunAt: now,
            lastRunStatus: "completed",
            nextRunAt: successOutcome.nextRunAt,
            updatedAt: now,
          })
          .where(eq(digitalEmployeeTasks.id, input.taskId));
    });

    return {
      taskId: input.taskId,
      runId: artifacts.run.id,
      nextRunAt: successOutcome.nextRunAt,
      status: successOutcome.status,
      lastRunStatus: "completed" as const,
    };
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown task execution error";
    const failedOutcome = resolveFailedTaskExecutionOutcome({
      currentStatus: task.status as TaskStatus,
      scheduleType: task.scheduleType,
      scheduleConfig,
      createdAt: task.createdAt,
      failedAt: now,
    });
    logDigitalEmployeeRuntimeError({
      logContext: `manual task execution failed for ${input.taskId}`,
      employeeId: input.employeeId,
      taskId: input.taskId,
      triggerType: "task_run",
      errorCode: "task_execution_failed",
      errorMessage,
      error,
    });

    const failedArtifacts = buildFailedScheduledTaskRunArtifacts({
      employeeId: input.employeeId,
      taskId: input.taskId,
      goal: task.goal,
      triggeredAt: now,
      triggeredBy: input.userId,
      inputSummary: `手动执行任务：${task.goal}`,
      errorMessage,
      executionSource: "manual",
    });

    await persistDigitalEmployeeFailureArtifactsOrThrow({
      code: "task_execution_failed",
      message: error instanceof Error ? error.message : "Unknown task execution error",
      logContext: `manual execution failure for ${input.taskId}`,
      artifacts: failedArtifacts,
      dbClient: {
        transaction: (callback) =>
          db.transaction((tx) => callback(createFailurePersistenceTx(tx as never))),
      },
      afterPersist: async (tx) => {
        await tx.insert(digitalEmployeeChatMessages).values(
          buildDigitalEmployeeBackgroundEventMessage({
            employeeId: input.employeeId,
            runId: failedArtifacts.run.id,
            title: "长期任务执行失败",
            content: failedArtifacts.run.errorMessage ?? "系统尝试手动执行长期任务，但执行失败。",
            details: [`任务：${task.goal}`],
            emphasis: "danger",
          })
        );
        await tx
          .update?.(digitalEmployeeTasks)
          .set({
            status: failedOutcome.status,
            lastRunAt: now,
            lastRunStatus: "failed",
            nextRunAt: failedOutcome.nextRunAt,
            updatedAt: now,
          })
          .where(eq(digitalEmployeeTasks.id, input.taskId));
      },
    });
  }
}

type ExecuteDigitalEmployeeRuntimeInput = {
  employee: DigitalEmployee;
  persona: DigitalEmployeePersona;
  actor: UserPromptContext;
  message: string;
  availableTools: ToolPromptContext[];
  memorySummaries: string[];
  conversationSummary?: string | null;
  now?: Date;
  kernelOverrides?: Partial<{
    decideIntent: (input: KernelInput) => Promise<IntentDecision>;
    draftIdentityUpdate: (input: KernelInput) => Promise<IdentityUpdateDraft>;
    draftTaskDelegation: (input: KernelInput) => Promise<TaskDelegationDraft>;
    postActionReason: (input: {
      truthState: DigitalEmployeeRun["truthState"];
      reason: string;
      shouldWriteMemory: boolean;
    }) => Promise<{
      truthStateRecommendation: TruthStateRecommendation;
      memoryWriteRecommendation: MemoryWriteRecommendation | null;
    }>;
  }>;
};

export async function executeDigitalEmployeeRuntime(
  input: ExecuteDigitalEmployeeRuntimeInput
) {
  const now = input.now ?? new Date();
  const request = routeDigitalEmployeeInput({
    employeeId: input.employee.id,
    actorUserId: input.actor.userId,
    source: "chat",
    message: input.message,
  });

  const context = loadDigitalEmployeeContext({
    employee: input.employee,
    persona: input.persona,
    actor: input.actor,
    tools: input.availableTools,
    memorySummaries: input.memorySummaries,
  });

  const kernelInput = {
    persona: context.persona,
    user: context.actor,
    tools: context.tools,
    memory: context.memory,
    runtime: {
      currentGoal: "handle digital employee request",
      currentTaskSummary: null,
      conversationSummary: input.conversationSummary ?? null,
      triggerType: request.triggerType,
    },
    message: request.message,
  } as const;

  const kernel = {
    decideIntent,
    draftIdentityUpdate,
    draftTaskDelegation,
    postActionReason,
    ...input.kernelOverrides,
  };

  const intent = await kernel.decideIntent(kernelInput);
  const run = createRunRecord({
    employeeId: input.employee.id,
    triggerType:
      request.triggerType === "conversation"
        ? "conversation_run"
        : request.triggerType === "task"
          ? "task_run"
          : "event_run",
    intentType: intent.intentType,
    triggeredBy: input.actor.userId,
    inputSummary: input.message,
    now,
  });

  const auditTrail = [
    createRunAuditEvent({
      runId: run.id,
      employeeId: run.employeeId,
      eventType: "intent_decided",
      payload: {
        intentType: intent.intentType,
      },
      createdBy: input.actor.userId,
      createdAt: now,
    }),
  ];

  enforceDigitalEmployeePolicy({
    intentType: intent.intentType,
    requiresAdmin: intent.requiresAdmin,
    relationshipToEmployee: input.actor.relationshipToEmployee,
  });

  auditTrail.push(
    createRunAuditEvent({
      runId: run.id,
      employeeId: run.employeeId,
      eventType: "permission_checked",
      payload: {
        allowed: true,
      },
      createdBy: input.actor.userId,
      createdAt: now,
    })
  );

  const identityDraft =
    intent.intentType === "identity_update"
      ? await kernel.draftIdentityUpdate(kernelInput)
      : null;
  const taskDraft =
    intent.intentType === "task_create_or_update"
      ? await kernel.draftTaskDelegation(kernelInput)
      : null;

  const runtimeDraft = buildRuntimeDraft({
    intent,
    draft: identityDraft ?? taskDraft,
  });

  if (runtimeDraft) {
    if (runtimeDraft.kind === "identity_update") {
      auditTrail.push(
        buildToolInvocationAuditEvent({
          runId: run.id,
          employeeId: input.employee.id,
          toolKey: "persona.update",
          createdBy: input.actor.userId,
          createdAt: now,
        })
      );
    }

    if (runtimeDraft.kind === "task_delegation") {
      const primaryToolKey =
        runtimeDraft.draft.operation === "update" ? "task.update" : "task.create";

      auditTrail.push(
        buildToolInvocationAuditEvent({
          runId: run.id,
          employeeId: input.employee.id,
          toolKey: primaryToolKey,
          goal: runtimeDraft.draft.goal,
          createdBy: input.actor.userId,
          createdAt: now,
        })
      );

      for (const toolKey of runtimeDraft.draft.toolRequirements) {
        if (
          hasToolInvocationAuditEvent(auditTrail, {
            toolKey,
            goal: runtimeDraft.draft.goal,
          })
        ) {
          continue;
        }

        auditTrail.push(
          buildToolInvocationAuditEvent({
            runId: run.id,
            employeeId: input.employee.id,
            toolKey,
            goal: runtimeDraft.draft.goal,
            createdBy: input.actor.userId,
            createdAt: now,
          })
        );
      }
    }

    auditTrail.push(
      createRunAuditEvent({
        runId: run.id,
        employeeId: run.employeeId,
        eventType: "draft_generated",
        payload: {
          kind: runtimeDraft.kind,
        },
        createdBy: input.actor.userId,
        createdAt: now,
      })
    );
  }

  const executionResult = runtimeDraft
    ? executeRuntimeDraft(runtimeDraft)
    : {
        status: "success" as const,
        effectType: "read_only" as const,
        truthStateHint: "已理解" as const,
        resourceId: null,
        summary: "当前请求无需执行结构化动作",
        payload: null,
      };

  const truthState = renderTruthState({
    executionStatus: executionResult.status,
    effectType: executionResult.effectType,
    reason: executionResult.summary,
  });

  const postAction = await kernel.postActionReason({
    truthState: truthState.state,
    reason: truthState.reason,
    shouldWriteMemory:
      executionResult.status === "success" &&
      executionResult.effectType !== "read_only",
  });

  return {
    request,
    context,
    intent,
    run: {
      ...run,
      status:
        executionResult.status === "success"
          ? "completed"
          : executionResult.status === "blocked"
            ? "draft_ready"
            : "failed",
      truthState: postAction.truthStateRecommendation.state,
      draftType: runtimeDraft?.kind ?? null,
      resultSummary: executionResult.summary,
      resultPayload: executionResult.payload,
      finishedAt: now,
    },
    taskDraft,
    identityDraft,
    runtimeDraft,
    executionResult,
    truthState: postAction.truthStateRecommendation,
    memoryWriteRecommendation: postAction.memoryWriteRecommendation,
    auditTrail,
  };
}

export async function executeAndPersistDigitalEmployeeChat(input: {
  userId: string;
  employeeId: string;
  message: string;
}) {
  const detail = await getDigitalEmployeeDetail(input.userId, input.employeeId);
  if (!detail) {
    throw createDigitalEmployeeError("not_found", "Not found");
  }

  let runtimeResult: Awaited<ReturnType<typeof executeDigitalEmployeeRuntime>> | null = null;
  const recentConversationSummary = await listDigitalEmployeeRecentConversationSummary(
    input.employeeId
  );
  try {
    runtimeResult = await executeDigitalEmployeeRuntime({
      employee: detail.employee,
      persona: detail.persona,
      actor: {
        userId: input.userId,
        displayName: undefined,
        relationshipToEmployee: detail.viewer.isAdmin ? "admin" : "member",
        permissions: detail.viewer.capabilities,
      },
      message: input.message,
      availableTools: buildDigitalEmployeeAvailableTools([
        "task.create",
        "task.update",
        "persona.update",
        "email.send",
      ]),
      memorySummaries: await listDigitalEmployeeMemorySummaries(input.employeeId),
      conversationSummary: recentConversationSummary,
    });
  } catch (error) {
    const errorMessage =
      error instanceof Error
        ? error.message
        : "Digital employee chat execution failed";
    logDigitalEmployeeRuntimeError({
      logContext: `chat execution failed for ${input.employeeId}`,
      employeeId: input.employeeId,
      triggerType: "conversation_run",
      errorCode: "runtime_execution_failed",
      errorMessage,
      error,
    });

    const failedArtifacts = buildFailedDigitalEmployeeChatRunArtifacts({
      employeeId: input.employeeId,
      userId: input.userId,
      message: input.message,
      errorMessage,
    });

    await persistDigitalEmployeeFailureArtifactsOrThrow({
      code: "runtime_execution_failed",
      message: error instanceof Error
        ? error.message
        : "Digital employee chat execution failed",
      logContext: `chat execution failure for ${input.employeeId}`,
      artifacts: failedArtifacts,
    });
  }

  if (!runtimeResult) {
    throw createDigitalEmployeeError(
      "runtime_execution_failed",
      "Digital employee chat execution failed"
    );
  }

  let persistedTaskId: string | null = null;

  try {
    await db.transaction(async (tx) => {
    await tx
      .update(digitalEmployeeChatMessages)
      .set({
        emphasis: "muted",
      })
      .where(
        and(
          eq(digitalEmployeeChatMessages.employeeId, input.employeeId),
          eq(digitalEmployeeChatMessages.messageType, "confirm"),
          eq(digitalEmployeeChatMessages.emphasis, "attention")
        )
      );

    if (
      runtimeResult.runtimeDraft?.kind === "identity_update" &&
      runtimeResult.identityDraft?.readyToExecute
    ) {
      await tx
        .update(digitalEmployeePersonas)
        .set({
          isCurrent: false,
        })
        .where(
          and(
            eq(digitalEmployeePersonas.employeeId, input.employeeId),
            eq(digitalEmployeePersonas.isCurrent, true)
          )
        );

      const patch = buildPersonaPatchFromDraft(runtimeResult.identityDraft);
      await tx.insert(digitalEmployeePersonas).values({
        id: crypto.randomUUID(),
        employeeId: input.employeeId,
        version: detail.persona.version + 1,
        identity: patch.identity ?? detail.persona.identity,
        responsibilities: patch.responsibilities ?? detail.persona.responsibilities,
        focusAreas: patch.focusAreas ?? detail.persona.focusAreas,
        communicationStyle:
          patch.communicationStyle ?? detail.persona.communicationStyle,
        adminRules: patch.adminRules ?? detail.persona.adminRules,
        memoryPreferences: detail.persona.memoryPreferences,
        isCurrent: true,
        createdBy: input.userId,
      });

      runtimeResult.auditTrail.push(
        createRunAuditEvent({
          runId: runtimeResult.run.id,
          employeeId: input.employeeId,
          eventType: "persona_updated",
          payload: {
            patch,
          },
          createdBy: input.userId,
        })
      );
    }

    if (
      runtimeResult.runtimeDraft?.kind === "task_delegation" &&
      runtimeResult.taskDraft?.readyToExecute
    ) {
      const taskInput = buildTaskCreateInputFromDraft(runtimeResult.taskDraft);
      const taskRows = await tx
        .select()
        .from(digitalEmployeeTasks)
        .where(eq(digitalEmployeeTasks.employeeId, input.employeeId))
        .orderBy(desc(digitalEmployeeTasks.createdAt));

      const similarTask = findSimilarTaskCandidate({
        taskInput,
        existingTasks: taskRows.map((task) => ({
          ...task,
          targetAudience: coerceJsonStringArray(task.targetAudience),
          scheduleConfig: coerceJsonRecord(task.scheduleConfig),
          contentScope: coerceJsonStringArray(task.contentScope),
          toolRequirements: coerceJsonStringArray(task.toolRequirements),
        })),
      });

      const updateCandidate = findTaskUpdateCandidate({
        message: input.message,
        taskDraft: runtimeResult.taskDraft,
        existingTasks: taskRows.map((task) => ({
          ...task,
          targetAudience: coerceJsonStringArray(task.targetAudience),
          scheduleConfig: coerceJsonRecord(task.scheduleConfig),
          contentScope: coerceJsonStringArray(task.contentScope),
          toolRequirements: coerceJsonStringArray(task.toolRequirements),
        })),
      });

      if (runtimeResult.taskDraft.operation === "update" && updateCandidate) {
        persistedTaskId = updateCandidate.id;
        const taskPatch = buildTaskUpdatePatchFromDraft(runtimeResult.taskDraft);
        const nextRunAt = buildNextRunAtForTask({
          status: updateCandidate.status as TaskStatus,
          scheduleType: taskPatch.scheduleType,
          scheduleConfig: taskPatch.scheduleConfig,
          createdAt: updateCandidate.createdAt,
          lastRunAt: updateCandidate.lastRunAt,
          now: new Date(),
        });

        await tx
          .update(digitalEmployeeTasks)
          .set({
            ...taskPatch,
            nextRunAt,
            updatedBy: input.userId,
            updatedAt: new Date(),
          })
          .where(eq(digitalEmployeeTasks.id, updateCandidate.id));

        runtimeResult.executionResult = {
          status: "success",
          effectType: "state_changed",
          truthStateHint: "已创建",
          resourceId: updateCandidate.id,
          summary: "长期任务已更新",
          payload: {
            operation: "update",
            taskId: updateCandidate.id,
            taskType: runtimeResult.taskDraft.taskType,
            schedule: taskPatch.scheduleConfig?.expression ?? runtimeResult.taskDraft.schedule,
            targetAudience: updateCandidate.targetAudience,
            deliveryChannel: updateCandidate.deliveryChannel,
          },
        };
        runtimeResult.truthState = {
          state: "已创建",
          reason: "系统已更新长期任务。",
        };
        runtimeResult.auditTrail.push(
          createRunAuditEvent({
            runId: runtimeResult.run.id,
            employeeId: input.employeeId,
            eventType: "task_updated",
            payload: {
              taskId: updateCandidate.id,
              nextSchedule:
                taskPatch.scheduleConfig?.expression ?? runtimeResult.taskDraft.schedule,
            },
            createdBy: input.userId,
          })
        );
      } else if (runtimeResult.taskDraft.operation === "update") {
        runtimeResult.executionResult = {
          status: "blocked",
          effectType: "no_effect",
          truthStateHint: "未完成",
          resourceId: null,
          summary: "未找到可更新的长期任务，暂未执行修改。",
          payload: {
            conflictType: "task_update_unresolved",
          },
        };
        runtimeResult.truthState = {
          state: "未完成",
          reason: "未找到可更新的长期任务，暂未执行修改。",
        };
      } else if (similarTask) {
        runtimeResult.executionResult = {
          status: "blocked",
          effectType: "no_effect",
          truthStateHint: "未完成",
          resourceId: null,
          summary: "已存在相似长期任务，暂未重复创建。",
          payload: {
            conflictType: "similar_task",
            existingTasks: [
              {
                id: similarTask.id,
                goal: similarTask.goal,
                status: similarTask.status,
              },
            ],
          },
        };
        runtimeResult.truthState = {
          state: "未完成",
          reason: "已存在相似长期任务，暂未重复创建。",
        };
        runtimeResult.auditTrail.push(
          createRunAuditEvent({
            runId: runtimeResult.run.id,
            employeeId: input.employeeId,
            eventType: "task_conflict_detected",
            payload: {
              existingTaskId: similarTask.id,
              existingTaskGoal: similarTask.goal,
            },
            createdBy: input.userId,
          })
        );
      } else {
        persistedTaskId = crypto.randomUUID();
        const nextRunAt = buildNextRunAtForTask({
          status: "active",
          scheduleType: taskInput.scheduleType,
          scheduleConfig: taskInput.scheduleConfig,
          createdAt: new Date(),
          lastRunAt: null,
          now: new Date(),
        });

        await tx.insert(digitalEmployeeTasks).values({
          id: persistedTaskId,
          employeeId: input.employeeId,
          status: "active",
          taskType: taskInput.taskType,
          goal: taskInput.goal,
          scheduleType: taskInput.scheduleType,
          scheduleConfig: taskInput.scheduleConfig,
          targetAudience: taskInput.targetAudience,
          deliveryChannel: taskInput.deliveryChannel,
          contentScope: taskInput.contentScope,
          toolRequirements: taskInput.toolRequirements,
          nextRunAt,
          createdBy: input.userId,
          updatedBy: input.userId,
        });

        runtimeResult.auditTrail.push(
          createRunAuditEvent({
            runId: runtimeResult.run.id,
            employeeId: input.employeeId,
            eventType: "task_created",
            payload: {
              taskId: persistedTaskId,
              goal: taskInput.goal,
            },
            createdBy: input.userId,
          })
        );
      }
    }

    const runPatch = buildRunPersistencePatch({
      draftType: runtimeResult.runtimeDraft?.kind ?? null,
      executionResult: runtimeResult.executionResult,
      truthState: runtimeResult.truthState,
      taskId: persistedTaskId,
    });

    const persistedRun = {
      ...runtimeResult.run,
      ...runPatch,
    };

    runtimeResult.auditTrail.push(
      createRunAuditEvent({
        runId: runtimeResult.run.id,
        employeeId: input.employeeId,
        eventType: "truth_rendered",
        payload: {
          state: runtimeResult.truthState.state,
          reason: runtimeResult.truthState.reason,
        },
        createdBy: input.userId,
      })
    );

    await tx.insert(digitalEmployeeRuns).values(persistedRun);

    const memoryRecord = buildDigitalEmployeeMemoryRecord({
      employeeId: input.employeeId,
      runId: persistedRun.id,
      userId: input.userId,
      recommendation: resolvePersistableMemoryRecommendation({
        recommendation: runtimeResult.memoryWriteRecommendation,
        executionResult: runtimeResult.executionResult,
      }),
    });

    if (memoryRecord) {
      await tx.insert(digitalEmployeeMemories).values(memoryRecord);
      runtimeResult.auditTrail.push(
        createRunAuditEvent({
          runId: runtimeResult.run.id,
          employeeId: input.employeeId,
          eventType: "memory_written",
          payload: {
            memoryId: memoryRecord.id,
            memoryType: memoryRecord.memoryType,
            summary: memoryRecord.summary,
          },
          createdBy: input.userId,
        })
      );
    }

    if (runtimeResult.auditTrail.length > 0) {
      await tx.insert(digitalEmployeeRunAudits).values(runtimeResult.auditTrail);
    }

      const messageCreatedAt = new Date();
      const persistedMessages = buildDigitalEmployeeChatMessages({
        requestMessage: input.message,
        result: runtimeResult,
      }).map((message) => ({
        id: message.id,
        employeeId: input.employeeId,
        runId: persistedRun.id,
        role:
          message.type === "user"
            ? "user"
            : message.type === "assistant"
              ? "assistant"
              : "system",
        messageType: message.type,
        title: message.title ?? null,
        content: message.content,
        badge: message.badge ?? null,
        emphasis: message.emphasis ?? null,
        details: message.details ?? [],
        createdBy: input.userId,
        createdAt: messageCreatedAt,
      }));

      if (persistedMessages.length > 0) {
        await tx.insert(digitalEmployeeChatMessages).values(persistedMessages);
      }

      runtimeResult.chatMessages = persistedMessages.map((message) => ({
        id: message.id,
        timestamp: message.createdAt.toISOString(),
        type: message.messageType as DigitalEmployeeChatMessage["type"],
        title: message.title ?? undefined,
        content: message.content,
        badge: message.badge ?? undefined,
        emphasis: (message.emphasis as DigitalEmployeeChatMessage["emphasis"] | null) ?? undefined,
        details: coerceJsonStringArray(message.details),
      }));

      runtimeResult.run = persistedRun;
    });
  } catch (error) {
    const errorMessage =
      error instanceof Error
        ? error.message
        : "Digital employee chat persistence failed";
    logDigitalEmployeeRuntimeError({
      logContext: `chat persistence failed for ${input.employeeId}`,
      employeeId: input.employeeId,
      triggerType: "conversation_run",
      errorCode: "runtime_execution_failed",
      errorMessage,
      error,
    });

    const failedArtifacts = buildFailedDigitalEmployeeChatRunArtifacts({
      employeeId: input.employeeId,
      userId: input.userId,
      message: input.message,
      errorMessage,
    });

    await persistDigitalEmployeeFailureArtifactsOrThrow({
      code: "runtime_execution_failed",
      message: error instanceof Error
        ? error.message
        : "Digital employee chat persistence failed",
      logContext: `chat transaction failure for ${input.employeeId}`,
      artifacts: failedArtifacts,
    });
  }

  return runtimeResult;
}
