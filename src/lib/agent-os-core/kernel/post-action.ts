import type { RuntimeInput } from "@/lib/agent-os-core/contracts/runtime-input";
import type {
  ExecutionResult,
  IntentDecision,
  TruthHint,
} from "@/lib/agent-os-core/contracts/run";
import type { RuntimeDraft } from "@/lib/agent-os-core/contracts/draft";
import type { MemorySuggestion } from "@/lib/agent-os-core/contracts/memory";
import { RUNTIME_REASON_CODES } from "@/lib/agent-os-core/contracts/runtime-codes";
import type { RuntimeProviders } from "@/lib/agent-os-core/contracts/providers";

export async function postAction(input: {
  runtimeInput: RuntimeInput;
  intent: IntentDecision;
  draft: RuntimeDraft;
  executionResult: ExecutionResult;
  providers?: Pick<RuntimeProviders, "kernelModel">;
}): Promise<{
  truthHint?: TruthHint;
  memorySuggestions: MemorySuggestion[];
}> {
  if (input.providers?.kernelModel) {
    const result = await input.providers.kernelModel.postAction({
      intent: input.intent,
      draft: {
        type: input.draft.type,
      },
      executionResult: {
        status: input.executionResult.status,
        summaryCode: input.executionResult.summaryCode,
        affectedTaskId: input.executionResult.affectedTaskId,
        affectedContactId: input.executionResult.affectedContactId,
        usedToolCapabilityCodes: input.executionResult.usedToolCapabilityCodes,
      },
      currentContact: {
        id: input.runtimeInput.currentContact.id,
        name: input.runtimeInput.currentContact.name,
      },
    });

    return {
      truthHint: result.truthHint,
      memorySuggestions: result.memorySuggestions,
    };
  }

  if (
    input.executionResult.status === "completed" &&
    input.intent.type === "conversation"
  ) {
    return {
      truthHint: {
        state: "understood",
        reasonCode: RUNTIME_REASON_CODES.CONVERSATION_UNDERSTOOD,
      },
      memorySuggestions: [],
    };
  }

  if (
    input.executionResult.status === "completed" &&
    input.intent.type === "task_create"
  ) {
    return {
      truthHint: {
        state: "created",
        reasonCode: RUNTIME_REASON_CODES.TASK_CREATED,
      },
      memorySuggestions: [
        {
          scope: "contact",
          contactId: input.runtimeInput.currentContact.id,
          summary: RUNTIME_REASON_CODES.TASK_CREATED,
          reasonCode: RUNTIME_REASON_CODES.TASK_CREATED,
        },
      ],
    };
  }

  return {
    memorySuggestions: [],
  };
}
