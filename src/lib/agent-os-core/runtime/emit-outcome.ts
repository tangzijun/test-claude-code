import type { RuntimeDraft } from "@/lib/agent-os-core/contracts/draft";
import type { MemorySuggestion } from "@/lib/agent-os-core/contracts/memory";
import type {
  ExecutionResult,
  IntentDecision,
  ResolvedContacts,
  RunOutcome,
} from "@/lib/agent-os-core/contracts/run";
import type { Truth } from "@/lib/agent-os-core/contracts/truth";

export function emitOutcome(input: {
  intent: IntentDecision;
  resolvedContacts?: ResolvedContacts;
  draft: RuntimeDraft;
  executionResult: ExecutionResult;
  truth: Truth;
  memorySuggestions: MemorySuggestion[];
}): RunOutcome {
  return {
    intent: input.intent,
    resolvedContacts: input.resolvedContacts,
    draft: input.draft,
    executionResult: input.executionResult,
    truth: input.truth,
    memorySuggestions: input.memorySuggestions,
  };
}
