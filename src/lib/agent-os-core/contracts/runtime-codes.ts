export const TRUTH_STATE_CODES = [
  "understood",
  "drafted",
  "created",
  "executed",
  "incomplete",
] as const;

export const RUN_STATUS_CODES = [
  "completed",
  "awaiting_clarification",
  "blocked",
  "failed",
] as const;

export const RUNTIME_REASON_CODES = {
  AGENT_INACTIVE: "agent_inactive",
  CONVERSATION_UNDERSTOOD: "conversation_understood",
  CURRENT_CONTACT_BLOCKED: "current_contact_blocked",
  TASK_CREATED: "task_created",
  TASK_CREATE_FORBIDDEN: "task_create_forbidden",
  CONTACT_TARGET_FORBIDDEN: "contact_target_forbidden",
  TARGET_CONTACT_MISSING: "target_contact_missing",
  TARGET_CONTACT_AMBIGUOUS: "target_contact_ambiguous",
  TARGET_CONTACT_INCOMPLETE: "target_contact_incomplete",
  BLOCKED: "blocked",
} as const;

export const EXECUTION_SUMMARY_CODES = {
  CONVERSATION_UNDERSTOOD: "conversation_understood",
  TASK_CREATED: "task_created",
} as const;

export type RuntimeReasonCode =
  (typeof RUNTIME_REASON_CODES)[keyof typeof RUNTIME_REASON_CODES];

export type ExecutionSummaryCode =
  (typeof EXECUTION_SUMMARY_CODES)[keyof typeof EXECUTION_SUMMARY_CODES];

const runtimeReasonCodeSet = new Set<RuntimeReasonCode>(
  Object.values(RUNTIME_REASON_CODES)
);

const executionSummaryCodeSet = new Set<ExecutionSummaryCode>(
  Object.values(EXECUTION_SUMMARY_CODES)
);

export function isRuntimeReasonCode(value: string): value is RuntimeReasonCode {
  return runtimeReasonCodeSet.has(value as RuntimeReasonCode);
}

export function isExecutionSummaryCode(
  value: string
): value is ExecutionSummaryCode {
  return executionSummaryCodeSet.has(value as ExecutionSummaryCode);
}
