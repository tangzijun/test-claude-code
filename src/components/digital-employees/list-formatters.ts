import { format } from "date-fns";
import { findDigitalEmployeeToolDefinition } from "@/lib/digital-employees/tools/registry";
import {
  formatDigitalEmployeeExecutionSourceLabel,
  formatDigitalEmployeeMemorySourceLabel,
} from "@/lib/digital-employees/display-labels";
import { resolveDigitalEmployeeMemorySourceQuickView } from "@/lib/digital-employees/memory-views";

type TaskScheduleShape = {
  scheduleType: string;
  scheduleConfig: Record<string, unknown> | null;
};

type RunDetailShape = {
  draftType: string | null;
  resultPayload: Record<string, unknown> | null;
};

type RunAuditShape = {
  eventType: string;
  payload: Record<string, unknown> | null;
};

type AuditBadge = {
  label: string;
  tone: "neutral" | "warning";
};

function localizeAudience(value: string) {
  if (value === "boss") return "老板";
  return value;
}

function normalizeScheduleExpressionForDisplay(expression: string | null) {
  if (!expression) {
    return null;
  }

  if (/^(daily|weekly|once|custom)@\d{2}:\d{2}$/.test(expression)) {
    return expression;
  }

  const cronMatch = expression.match(/^(\d{1,2})\s+(\d{1,2})\s+\*\s+\*\s+\*$/);
  if (!cronMatch) {
    return expression;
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
    return expression;
  }

  return `daily@${hour.toString().padStart(2, "0")}:${minute
    .toString()
    .padStart(2, "0")}`;
}

function formatDeliveryTimestamp(value: unknown) {
  if (typeof value !== "string") {
    return null;
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return format(date, "yyyy-MM-dd HH:mm");
}

export function formatTaskSchedule(task: TaskScheduleShape) {
  const expression =
    task.scheduleConfig &&
    typeof task.scheduleConfig.expression === "string" &&
    task.scheduleConfig.expression.length > 0
      ? task.scheduleConfig.expression
      : null;

  return normalizeScheduleExpressionForDisplay(expression) ?? task.scheduleType;
}

export function formatTaskAudience(audience: string[]) {
  return audience.map(localizeAudience).join("、");
}

export function formatTaskRunTimestamp(value: Date | null) {
  if (!value) return "未安排";
  return format(value, "yyyy-MM-dd HH:mm");
}

export function formatTaskLastRunStatus(value: string | null) {
  switch (value) {
    case "completed":
      return "已完成";
    case "failed":
      return "失败";
    case "executing":
      return "执行中";
    case "draft_ready":
      return "已生成草稿";
    case "awaiting_clarification":
      return "等待补充";
    case "intent_decided":
      return "已完成意图判断";
    case "context_loaded":
      return "已加载上下文";
    case "received":
      return "已接收";
    default:
      return "暂无记录";
  }
}

export function buildRunDetailSections(run: RunDetailShape) {
  if (!run.resultPayload) return [];

  if (run.draftType === "task_delegation") {
    const audience = Array.isArray(run.resultPayload.targetAudience)
      ? (run.resultPayload.targetAudience as string[])
      : [];

    return [
      typeof run.resultPayload.taskType === "string"
        ? { label: "任务类型", value: run.resultPayload.taskType }
        : null,
      typeof run.resultPayload.schedule === "string"
        ? {
            label: "调度",
            value: normalizeScheduleExpressionForDisplay(run.resultPayload.schedule),
          }
        : null,
      audience.length > 0
        ? { label: "发送对象", value: formatTaskAudience(audience) }
        : null,
      typeof run.resultPayload.deliveryChannel === "string"
        ? { label: "发送渠道", value: run.resultPayload.deliveryChannel }
        : null,
      formatDeliveryTimestamp(run.resultPayload.deliveredAt)
        ? {
            label: "发送时间",
            value: formatDeliveryTimestamp(run.resultPayload.deliveredAt) ?? "",
          }
        : null,
      typeof run.resultPayload.deliveryId === "string"
        ? { label: "投递编号", value: run.resultPayload.deliveryId }
        : null,
    ].filter((item): item is { label: string; value: string } => Boolean(item));
  }

  if (run.draftType === "identity_update") {
    const patch =
      run.resultPayload.patch &&
      typeof run.resultPayload.patch === "object" &&
      !Array.isArray(run.resultPayload.patch)
        ? (run.resultPayload.patch as Record<string, unknown>)
        : null;

    if (!patch) return [];

    return [
      typeof patch.identity === "string"
        ? { label: "身份", value: patch.identity }
        : null,
      Array.isArray(patch.focusAreas) && patch.focusAreas.length > 0
        ? {
            label: "关注重点",
            value: (patch.focusAreas as string[]).join("、"),
          }
        : null,
    ].filter((item): item is { label: string; value: string } => Boolean(item));
  }

  return [];
}

export function formatRunAuditEventLabel(
  eventType: string,
  options?: {
    runStatus?: string | null;
  }
) {
  return formatRunAuditEventLabelWithContext(eventType, options);
}

export function formatRunAuditEventLabelWithContext(
  eventType: string,
  options?: {
    runStatus?: string | null;
  }
) {
  switch (eventType) {
    case "intent_decided":
      return "已完成意图判断";
    case "permission_checked":
      return "已完成权限校验";
    case "draft_generated":
      return "已生成结构化草稿";
    case "persona_updated":
      return "已更新 Persona";
    case "employee_renamed":
      return "已更新数字员工名称";
    case "task_created":
      return "已创建长期任务";
    case "task_updated":
      return "已更新长期任务";
    case "task_status_updated":
      return "已更新长期任务状态";
    case "task_executed":
      return "已按调度执行长期任务";
    case "tool_invoked":
      return options?.runStatus === "draft_ready" ? "已声明工具需求" : "已调用工具";
    case "memory_written":
      return "已写入长期记忆";
    case "memory_invalidated":
      return "已将长期记忆标记失效";
    case "memory_reactivated":
      return "已恢复长期记忆有效状态";
    case "task_conflict_detected":
      return "检测到相似长期任务";
    case "truth_rendered":
      return "已生成 truth state";
    case "execution_failed":
      return "执行失败";
    default:
      return eventType;
  }
}

export function formatRunAuditEventSummary(audit: RunAuditShape) {
  if (audit.eventType === "task_created" && typeof audit.payload?.goal === "string") {
    return audit.payload.goal;
  }

  if (
    audit.eventType === "task_updated" &&
    typeof audit.payload?.nextSchedule === "string"
  ) {
    return `已改为：${normalizeScheduleExpressionForDisplay(audit.payload.nextSchedule)}`;
  }

  if (
    audit.eventType === "task_status_updated" &&
    typeof audit.payload?.nextStatus === "string"
  ) {
    const statusLabel =
      audit.payload.nextStatus === "paused"
        ? "已暂停"
        : audit.payload.nextStatus === "active"
          ? "已恢复"
          : audit.payload.nextStatus === "archived"
            ? "已归档"
            : audit.payload.nextStatus;

    return `状态：${statusLabel}`;
  }

  if (audit.eventType === "task_executed" && typeof audit.payload?.goal === "string") {
    return audit.payload.executionSource === "manual"
      ? `手动执行 · ${audit.payload.goal}`
      : audit.payload.goal;
  }

  if (
    audit.eventType === "memory_written" &&
    typeof audit.payload?.summary === "string"
  ) {
    return audit.payload.summary;
  }

  if (
    audit.eventType === "memory_invalidated" &&
    typeof audit.payload?.summary === "string"
  ) {
    return audit.payload.summary;
  }

  if (
    audit.eventType === "memory_reactivated" &&
    typeof audit.payload?.summary === "string"
  ) {
    return audit.payload.summary;
  }

  if (
    audit.eventType === "tool_invoked" &&
    typeof audit.payload?.toolKey === "string"
  ) {
    const definition = findDigitalEmployeeToolDefinition(audit.payload.toolKey);
    const toolLabel = definition?.purpose ?? audit.payload.toolKey;
    const goal =
      typeof audit.payload.goal === "string" ? audit.payload.goal : null;
    return goal ? `${toolLabel} · ${goal}` : toolLabel;
  }

  if (
    audit.eventType === "task_conflict_detected" &&
    typeof audit.payload?.existingTaskGoal === "string"
  ) {
    return audit.payload.existingTaskGoal;
  }

  if (
    audit.eventType === "draft_generated" &&
    typeof audit.payload?.kind === "string"
  ) {
    return `draft: ${audit.payload.kind}`;
  }

  if (
    audit.eventType === "employee_renamed" &&
    typeof audit.payload?.nextName === "string"
  ) {
    return `新名称：${audit.payload.nextName}`;
  }

  if (
    audit.eventType === "persona_updated" &&
    audit.payload?.patch &&
    typeof audit.payload.patch === "object" &&
    !Array.isArray(audit.payload.patch)
  ) {
    const patch = audit.payload.patch as Record<string, unknown>;
    if (typeof patch.identity === "string") {
      return `身份更新为：${patch.identity}`;
    }
  }

  if (
    audit.eventType === "execution_failed" &&
    typeof audit.payload?.errorMessage === "string"
  ) {
    const actionLabel =
      audit.payload?.action === "persona_update"
        ? "Persona 更新失败"
        : audit.payload?.action === "employee_rename"
          ? "数字员工名称更新失败"
        : audit.payload?.action === "task_create"
          ? "长期任务创建失败"
        : audit.payload?.action === "task_schedule_update"
          ? "任务调度更新失败"
        : audit.payload?.action === "task_status_update"
          ? "任务状态更新失败"
          : audit.payload?.action === "memory_invalidation"
            ? "长期记忆失效失败"
            : audit.payload?.action === "memory_reactivation"
              ? "长期记忆恢复失败"
          : null;

    return actionLabel
      ? `${actionLabel} · ${audit.payload.errorMessage}`
      : audit.payload.errorMessage;
  }

  return null;
}

export function buildRunAuditEventBadges(audit: RunAuditShape): AuditBadge[] {
  if (
    audit.eventType === "tool_invoked" &&
    typeof audit.payload?.toolKey === "string"
  ) {
    const definition = findDigitalEmployeeToolDefinition(audit.payload.toolKey);
    if (!definition) {
      return [];
    }

    return [
      { label: definition.category, tone: "neutral" },
      {
        label: `${definition.riskLevel} risk`,
        tone: definition.riskLevel === "high" ? "warning" : "neutral",
      },
    ];
  }

  if (audit.eventType === "memory_written") {
    const badges: AuditBadge[] = [];

    if (typeof audit.payload?.memoryType === "string") {
      badges.push({
        label:
          audit.payload.memoryType === "observation"
            ? "观察记忆"
            : audit.payload.memoryType,
        tone: "neutral",
      });
    }

    if (typeof audit.payload?.sourceType === "string") {
      badges.push({
        label: formatDigitalEmployeeMemorySourceLabel(audit.payload.sourceType),
        tone: "neutral",
      });
    }

    return badges;
  }

  if (audit.eventType === "memory_invalidated") {
    return [{ label: "已失效", tone: "warning" }];
  }

  if (audit.eventType === "memory_reactivated") {
    return [{ label: "已恢复有效", tone: "neutral" }];
  }

  if (audit.eventType === "task_executed" && audit.payload?.executionSource === "manual") {
    return [{ label: formatDigitalEmployeeExecutionSourceLabel("manual"), tone: "neutral" }];
  }

  if (audit.eventType === "execution_failed") {
    const sourceLabel = formatDigitalEmployeeExecutionSourceLabel(
      typeof audit.payload?.executionSource === "string"
        ? audit.payload.executionSource
        : null
    );

    const badges = [
      { label: sourceLabel, tone: "neutral" as const },
      { label: "执行失败", tone: "warning" as const },
    ];

    if (audit.payload?.action === "persona_update") {
      badges.unshift({ label: "Persona 治理", tone: "neutral" as const });
    } else if (audit.payload?.action === "employee_rename") {
      badges.unshift({ label: "名称治理", tone: "neutral" as const });
    } else if (audit.payload?.action === "task_create") {
      badges.unshift({ label: "任务治理", tone: "neutral" as const });
    } else if (audit.payload?.action === "task_schedule_update") {
      badges.unshift({ label: "任务治理", tone: "neutral" as const });
    } else if (audit.payload?.action === "task_status_update") {
      badges.unshift({ label: "任务治理", tone: "neutral" as const });
    } else if (
      audit.payload?.action === "memory_invalidation" ||
      audit.payload?.action === "memory_reactivation"
    ) {
      badges.unshift({ label: "记忆治理", tone: "neutral" as const });
    }

    return badges;
  }

  return [];
}

export function buildRunAuditEventLink(
  audit: RunAuditShape,
  employeeId: string
) {
  if (
    audit.eventType === "memory_written" ||
    audit.eventType === "memory_invalidated" ||
    audit.eventType === "memory_reactivated"
  ) {
    const memoryId =
      typeof audit.payload?.memoryId === "string" ? audit.payload.memoryId : null;
    const quickView =
      audit.eventType === "memory_invalidated"
        ? "invalidated"
        : resolveDigitalEmployeeMemorySourceQuickView(
            typeof audit.payload?.sourceType === "string"
              ? audit.payload.sourceType
              : null
          );

    return {
      href: memoryId
        ? `/console/digital-employees/${employeeId}/memories?view=${quickView}&focusMemory=${memoryId}`
        : `/console/digital-employees/${employeeId}/memories?view=${quickView}`,
      label: "查看记忆",
    };
  }

  return null;
}
