const RUN_QUICK_VIEWS = ["all", "governance", "recent", "attention"] as const;
const RUN_ATTENTION_KINDS = ["all", "failed", "stalled"] as const;
const RUN_GOVERNANCE_KINDS = [
  "all",
  "task",
  "persona",
  "memory",
  "system",
] as const;
const RUN_TRUTH_STATES = ["all", "已创建", "已执行", "已理解", "未完成"] as const;
const RUN_DRAFT_TYPES = ["all", "task_delegation", "identity_update", "none"] as const;
const RUN_TRIGGER_TYPES = ["all", "conversation_run", "task_run", "event_run"] as const;

export type DigitalEmployeeRunQuickView = (typeof RUN_QUICK_VIEWS)[number];
export type DigitalEmployeeRunAttentionKind = (typeof RUN_ATTENTION_KINDS)[number];
export type DigitalEmployeeRunGovernanceKind =
  (typeof RUN_GOVERNANCE_KINDS)[number];
export type DigitalEmployeeRunTruthState = (typeof RUN_TRUTH_STATES)[number];
export type DigitalEmployeeRunDraftType = (typeof RUN_DRAFT_TYPES)[number];
export type DigitalEmployeeRunTriggerType = (typeof RUN_TRIGGER_TYPES)[number];
export type DigitalEmployeeRunTaskFilter = string | "all";

export function resolveDigitalEmployeeRunQuickView(
  value?: string | null
): DigitalEmployeeRunQuickView {
  return RUN_QUICK_VIEWS.includes(value as DigitalEmployeeRunQuickView)
    ? (value as DigitalEmployeeRunQuickView)
    : "all";
}

export function resolveDigitalEmployeeRunAttentionKind(
  value?: string | null
): DigitalEmployeeRunAttentionKind {
  return RUN_ATTENTION_KINDS.includes(value as DigitalEmployeeRunAttentionKind)
    ? (value as DigitalEmployeeRunAttentionKind)
    : "all";
}

export function resolveDigitalEmployeeRunGovernanceKind(
  value?: string | null
): DigitalEmployeeRunGovernanceKind {
  return RUN_GOVERNANCE_KINDS.includes(value as DigitalEmployeeRunGovernanceKind)
    ? (value as DigitalEmployeeRunGovernanceKind)
    : "all";
}

export function resolveDigitalEmployeeRunTruthState(
  value?: string | null
): DigitalEmployeeRunTruthState {
  return RUN_TRUTH_STATES.includes(value as DigitalEmployeeRunTruthState)
    ? (value as DigitalEmployeeRunTruthState)
    : "all";
}

export function resolveDigitalEmployeeRunDraftType(
  value?: string | null
): DigitalEmployeeRunDraftType {
  return RUN_DRAFT_TYPES.includes(value as DigitalEmployeeRunDraftType)
    ? (value as DigitalEmployeeRunDraftType)
    : "all";
}

export function resolveDigitalEmployeeRunTriggerType(
  value?: string | null
): DigitalEmployeeRunTriggerType {
  return RUN_TRIGGER_TYPES.includes(value as DigitalEmployeeRunTriggerType)
    ? (value as DigitalEmployeeRunTriggerType)
    : "all";
}

export function resolveDigitalEmployeeRunTaskId(
  value?: string | null
): DigitalEmployeeRunTaskFilter {
  const trimmed = value?.trim();
  return trimmed ? trimmed : "all";
}
