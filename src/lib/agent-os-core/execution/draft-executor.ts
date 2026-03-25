import type { RuntimeDraft } from "@/lib/agent-os-core/contracts/draft";
import type { ExecutionResult } from "@/lib/agent-os-core/contracts/run";
import { EXECUTION_SUMMARY_CODES } from "@/lib/agent-os-core/contracts/runtime-codes";

export async function executeDraft(input: {
  draft: RuntimeDraft;
}): Promise<ExecutionResult> {
  if (input.draft.type === "task") {
    return {
      status: "completed",
      summaryCode: EXECUTION_SUMMARY_CODES.TASK_CREATED,
      affectedContactId: input.draft.task.targetContactId ?? null,
      usedToolCapabilityCodes: input.draft.task.requiredToolCapabilityCodes,
    };
  }

  return {
    status: "completed",
    summaryCode: EXECUTION_SUMMARY_CODES.CONVERSATION_UNDERSTOOD,
    usedToolCapabilityCodes: [],
  };
}
