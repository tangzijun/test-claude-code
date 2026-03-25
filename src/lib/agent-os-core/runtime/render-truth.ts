import type { Truth } from "@/lib/agent-os-core/contracts/truth";
import type { TruthHint, ExecutionResult } from "@/lib/agent-os-core/contracts/run";
import {
  EXECUTION_SUMMARY_CODES,
  RUNTIME_REASON_CODES,
} from "@/lib/agent-os-core/contracts/runtime-codes";
import type { ContactAccessPolicyResult } from "@/lib/agent-os-core/policies/contact-access-policy";

export function renderTruth(input: {
  policyResult: ContactAccessPolicyResult;
  executionResult: ExecutionResult;
  truthHint?: TruthHint;
}): Truth {
  if (!input.policyResult.allowed) {
    return {
      state: input.policyResult.truthState ?? "incomplete",
      reasonCode: input.policyResult.reasonCode ?? RUNTIME_REASON_CODES.BLOCKED,
    };
  }

  if (input.truthHint) {
    return {
      state: input.truthHint.state,
      reasonCode: input.truthHint.reasonCode,
      summary: input.truthHint.summary,
    };
  }

  if (
    input.executionResult.summaryCode === EXECUTION_SUMMARY_CODES.TASK_CREATED
  ) {
    return {
      state: "created",
      reasonCode: RUNTIME_REASON_CODES.TASK_CREATED,
    };
  }

  return {
    state: "understood",
    reasonCode: RUNTIME_REASON_CODES.CONVERSATION_UNDERSTOOD,
  };
}
