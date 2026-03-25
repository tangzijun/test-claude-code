import type {
  IdentityUpdateDraft,
  IntentDecision,
  TaskDelegationDraft,
} from "@/lib/digital-employees/os-protocols";

export function buildRuntimeDraft(input: {
  intent: IntentDecision;
  draft: IdentityUpdateDraft | TaskDelegationDraft | null;
}) {
  if (!input.draft) {
    return null;
  }

  if (input.intent.intentType === "identity_update") {
    return {
      kind: "identity_update" as const,
      draft: input.draft as IdentityUpdateDraft,
    };
  }

  if (input.intent.intentType === "task_create_or_update") {
    return {
      kind: "task_delegation" as const,
      draft: input.draft as TaskDelegationDraft,
    };
  }

  return null;
}
