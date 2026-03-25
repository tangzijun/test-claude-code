import type {
  ContactResolutionStatusCode,
  IntentTypeCode,
  RunStatusCode,
  TruthStateCode,
} from "./state-codes";
import type { RuntimeDraft } from "./draft";
import type { MemorySuggestion } from "./memory";
import type { Truth } from "./truth";
import type {
  ExecutionSummaryCode,
  RuntimeReasonCode,
} from "./runtime-codes";

export type IntentDecision = {
  type: IntentTypeCode;
  goal?: string | null;
};

export type ExecutionResult = {
  status: RunStatusCode;
  summaryCode: ExecutionSummaryCode | RuntimeReasonCode;
  affectedTaskId?: string | null;
  affectedContactId?: string | null;
  usedToolCapabilityCodes: string[];
  payload?: Record<string, unknown>;
};

export type ResolvedContacts = {
  resolutionStatus: ContactResolutionStatusCode;
  targets: Array<{
    id: string;
    name: string;
  }>;
  missingRequirements?: string[];
};

export type TruthHint = {
  state: TruthStateCode;
  reasonCode: RuntimeReasonCode;
  summary?: string | null;
};

export type RunOutcome = {
  intent: IntentDecision;
  resolvedContacts?: ResolvedContacts;
  draft: RuntimeDraft;
  executionResult: ExecutionResult;
  truth: Truth;
  memorySuggestions: MemorySuggestion[];
};
