export type TruthStateCode =
  | "understood"
  | "drafted"
  | "created"
  | "executed"
  | "incomplete";

export type RunStatusCode =
  | "completed"
  | "awaiting_clarification"
  | "blocked"
  | "failed";

export type IntentTypeCode =
  | "conversation"
  | "task_create"
  | "task_update"
  | "identity_update"
  | "action_execute"
  | "clarification";

export type DraftTypeCode = "none" | "task" | "identity" | "action";

export type MemoryScopeCode = "agent" | "contact";

export type ContactResolutionStatusCode =
  | "resolved"
  | "not_found"
  | "ambiguous"
  | "incomplete";
