import type { DraftTypeCode } from "./state-codes";
import type { TaskDraft } from "./task";

export type IdentityDraft = {
  identityPatch?: string | null;
  responsibilityPatches?: string[];
};

export type ActionDraft = {
  actionCode: string;
  targetContactId?: string | null;
  requiredToolCapabilityCodes: string[];
  payload?: Record<string, unknown>;
};

export type RuntimeDraft =
  | { type: "none" }
  | { type: "task"; task: TaskDraft }
  | { type: "identity"; identity: IdentityDraft }
  | { type: "action"; action: ActionDraft };

export type DraftSummary = {
  type: DraftTypeCode;
  readyToExecute: boolean;
  missingRequirements?: string[];
};
