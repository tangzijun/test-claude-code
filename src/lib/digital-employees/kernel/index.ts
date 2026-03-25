import type { MemoryWriteRecommendation, TruthStateRecommendation } from "@/lib/digital-employees/os-protocols";
import {
  ActionDraftSchema,
  IdentityUpdateDraftSchema,
  KernelDecisionEnvelopeSchema,
  TaskDelegationDraftSchema,
  type IdentityUpdateDraft,
  type IntentDecision,
  type KernelDecisionEnvelope,
  type TaskDelegationDraft,
} from "@/lib/digital-employees/os-protocols";
import type { KernelInput } from "@/lib/digital-employees/os-types";
import { draftIdentityUpdate, draftTaskDelegation } from "@/lib/digital-employees/kernel/action-draft";
import { decideIntent } from "@/lib/digital-employees/kernel/intent-decision";
import { postActionReason } from "@/lib/digital-employees/kernel/post-action";

export {
  decideIntent,
  draftIdentityUpdate,
  draftTaskDelegation,
  postActionReason,
};

type EnvelopeInput = {
  intent: IntentDecision;
  draft:
    | { kind: "identity_update"; value: IdentityUpdateDraft }
    | { kind: "task_delegation"; value: TaskDelegationDraft }
    | IdentityUpdateDraft
    | TaskDelegationDraft
    | null;
  truthState: TruthStateRecommendation;
  memoryWrite: MemoryWriteRecommendation | null;
};

function normalizeDraft(input: EnvelopeInput["draft"], intent: IntentDecision) {
  if (!input) {
    return null;
  }

  if ("kind" in input) {
    return ActionDraftSchema.parse(input);
  }

  if (intent.intentType === "identity_update") {
    return ActionDraftSchema.parse({
      kind: "identity_update",
      value: IdentityUpdateDraftSchema.parse(input),
    });
  }

  if (intent.intentType === "task_create_or_update") {
    return ActionDraftSchema.parse({
      kind: "task_delegation",
      value: TaskDelegationDraftSchema.parse(input),
    });
  }

  return null;
}

export function assembleKernelDecisionEnvelope(
  input: EnvelopeInput
): KernelDecisionEnvelope {
  return KernelDecisionEnvelopeSchema.parse({
    intent: input.intent,
    draft: normalizeDraft(input.draft, input.intent),
    truthState: input.truthState,
    memoryWrite: input.memoryWrite,
  });
}

export async function decideAndDraft(input: KernelInput) {
  const intent = await decideIntent(input);

  if (intent.intentType === "identity_update") {
    return draftIdentityUpdate(input);
  }

  if (intent.intentType === "task_create_or_update") {
    return draftTaskDelegation(input);
  }

  return null;
}
