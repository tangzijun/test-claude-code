import type { RuntimeInput } from "@/lib/agent-os-core/contracts/runtime-input";
import type { IntentDecision, ResolvedContacts } from "@/lib/agent-os-core/contracts/run";
import { RUNTIME_REASON_CODES } from "@/lib/agent-os-core/contracts/runtime-codes";
import {
  enforceContactAccessPolicy,
  type ContactAccessPolicyResult,
} from "@/lib/agent-os-core/policies/contact-access-policy";

export async function enforcePolicy(input: {
  runtimeInput: RuntimeInput;
  intent: IntentDecision;
  resolvedContacts?: ResolvedContacts;
}): Promise<ContactAccessPolicyResult> {
  if (input.runtimeInput.agent.status !== "active") {
    return {
      allowed: false,
      runStatus: "blocked",
      truthState: "incomplete",
      reasonCode: RUNTIME_REASON_CODES.AGENT_INACTIVE,
    };
  }

  if (input.runtimeInput.currentContact.status === "blocked") {
    return {
      allowed: false,
      runStatus: "blocked",
      truthState: "incomplete",
      reasonCode: RUNTIME_REASON_CODES.CURRENT_CONTACT_BLOCKED,
    };
  }

  return enforceContactAccessPolicy({
    currentContact: input.runtimeInput.currentContact,
    intent: input.intent,
    resolvedContacts: input.resolvedContacts,
  });
}
