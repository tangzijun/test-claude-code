import type { RuntimeDraft } from "@/lib/agent-os-core/contracts/draft";
import type { RuntimeInput } from "@/lib/agent-os-core/contracts/runtime-input";
import type {
  ExecutionResult,
  IntentDecision,
  ResolvedContacts,
} from "@/lib/agent-os-core/contracts/run";
import type { ContactAccessPolicyResult } from "@/lib/agent-os-core/policies/contact-access-policy";
import { executeDraft } from "@/lib/agent-os-core/execution/draft-executor";

export async function execute(input: {
  runtimeInput: RuntimeInput;
  intent: IntentDecision;
  draft: RuntimeDraft;
  resolvedContacts?: ResolvedContacts;
  policyResult: ContactAccessPolicyResult;
}): Promise<ExecutionResult> {
  if (!input.policyResult.allowed) {
    return {
      status: input.policyResult.runStatus ?? "blocked",
      summaryCode: input.policyResult.reasonCode ?? "blocked",
      usedToolCapabilityCodes: [],
    };
  }

  return executeDraft({
    draft: input.draft,
  });
}
