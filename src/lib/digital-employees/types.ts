export const DIGITAL_EMPLOYEE_STATUSES = [
  "active",
  "paused",
  "archived",
] as const;

export const TASK_STATUSES = [
  "draft",
  "active",
  "paused",
  "blocked",
  "completed",
  "archived",
] as const;

export const RUN_STATUSES = [
  "received",
  "context_loaded",
  "intent_decided",
  "awaiting_clarification",
  "draft_ready",
  "executing",
  "completed",
  "failed",
] as const;

export const TRUTH_STATES = [
  "已理解",
  "已生成草稿",
  "已创建",
  "已执行",
  "未完成",
] as const;

export const DIGITAL_EMPLOYEE_TRIGGER_TYPES = [
  "conversation_run",
  "task_run",
  "event_run",
] as const;

export const DIGITAL_EMPLOYEE_TASK_TYPES = [
  "scheduled_insight_report",
  "scheduled_digest",
  "manual_analysis",
] as const;

export const DIGITAL_EMPLOYEE_SCHEDULE_TYPES = [
  "once",
  "daily",
  "weekly",
  "custom",
] as const;

export const DIGITAL_EMPLOYEE_DELIVERY_CHANNELS = [
  "email",
  "dingtalk",
  "in_app",
  "unknown",
] as const;

export const DIGITAL_EMPLOYEE_DRAFT_TYPES = [
  "identity_update",
  "task_delegation",
  "tool_action",
] as const;

export const DIGITAL_EMPLOYEE_ADMIN_CAPABILITIES = [
  "persona_manage",
  "task_manage",
  "tool_manage",
  "memory_manage",
  "use",
] as const;

export type DigitalEmployeeStatus = (typeof DIGITAL_EMPLOYEE_STATUSES)[number];
export type TaskStatus = (typeof TASK_STATUSES)[number];
export type RunStatus = (typeof RUN_STATUSES)[number];
export type TruthState = (typeof TRUTH_STATES)[number];
export type DigitalEmployeeTriggerType =
  (typeof DIGITAL_EMPLOYEE_TRIGGER_TYPES)[number];
export type DigitalEmployeeTaskType =
  (typeof DIGITAL_EMPLOYEE_TASK_TYPES)[number];
export type DigitalEmployeeScheduleType =
  (typeof DIGITAL_EMPLOYEE_SCHEDULE_TYPES)[number];
export type DigitalEmployeeDeliveryChannel =
  (typeof DIGITAL_EMPLOYEE_DELIVERY_CHANNELS)[number];
export type DigitalEmployeeDraftType =
  (typeof DIGITAL_EMPLOYEE_DRAFT_TYPES)[number];
export type DigitalEmployeeAdminCapability =
  (typeof DIGITAL_EMPLOYEE_ADMIN_CAPABILITIES)[number];

export type DigitalEmployee = {
  id: string;
  orgId: string;
  name: string;
  status: DigitalEmployeeStatus;
  createdBy: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type DigitalEmployeePersona = {
  id: string;
  employeeId: string;
  version: number;
  identity: string;
  responsibilities: string[];
  focusAreas: string[];
  communicationStyle: Record<string, unknown>;
  adminRules: Record<string, unknown>;
  memoryPreferences: Record<string, unknown>;
  isCurrent: boolean;
  createdBy: string | null;
  createdAt: Date;
};

export type DigitalEmployeeAdmin = {
  id: string;
  employeeId: string;
  userId: string;
  capabilities: DigitalEmployeeAdminCapability[];
  createdBy: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type DigitalEmployeeTask = {
  id: string;
  employeeId: string;
  status: TaskStatus;
  taskType: DigitalEmployeeTaskType | string;
  goal: string;
  scheduleType: DigitalEmployeeScheduleType | string;
  scheduleConfig: Record<string, unknown> | null;
  targetAudience: string[];
  deliveryChannel: DigitalEmployeeDeliveryChannel | string;
  contentScope: string[];
  toolRequirements: string[];
  nextRunAt: Date | null;
  lastRunAt: Date | null;
  lastRunStatus: RunStatus | null;
  createdBy: string | null;
  updatedBy: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type DigitalEmployeeRun = {
  id: string;
  employeeId: string;
  taskId: string | null;
  triggerType: DigitalEmployeeTriggerType;
  status: RunStatus;
  truthState: TruthState;
  intentType: string;
  draftType: DigitalEmployeeDraftType | null;
  inputSummary: string | null;
  resultSummary: string | null;
  resultPayload: Record<string, unknown> | null;
  errorCode: string | null;
  errorMessage: string | null;
  triggeredBy: string | null;
  startedAt: Date;
  finishedAt: Date | null;
  createdAt: Date;
};

export type DigitalEmployeeRunAudit = {
  id: string;
  runId: string;
  employeeId: string;
  eventType: string;
  payload: Record<string, unknown> | null;
  createdBy: string | null;
  createdAt: Date;
};

export type DigitalEmployeeMemory = {
  id: string;
  employeeId: string;
  runId: string | null;
  memoryType: string;
  summary: string;
  rationale: string | null;
  sourceType: string;
  status: string;
  invalidatedAt: Date | null;
  invalidatedBy: string | null;
  createdBy: string | null;
  createdAt: Date;
};
