import type { CurrentContactSnapshot } from "@/lib/agent-os-core/contracts/contact";
import type { IntentDecision, ResolvedContacts } from "@/lib/agent-os-core/contracts/run";
import { RUNTIME_REASON_CODES } from "@/lib/agent-os-core/contracts/runtime-codes";
import type { RuntimeReasonCode } from "@/lib/agent-os-core/contracts/runtime-codes";
import type { RunStatusCode, TruthStateCode } from "@/lib/agent-os-core/contracts/state-codes";

type PolicyRunStatus = Exclude<RunStatusCode, "completed">;

export type ContactAccessPolicyResult = {
  allowed: boolean;
  runStatus?: PolicyRunStatus;
  truthState?: TruthStateCode;
  reasonCode?: RuntimeReasonCode;
  missingRequirements?: string[];
};

export function enforceContactAccessPolicy(input: {
  currentContact: CurrentContactSnapshot;
  intent: IntentDecision;
  resolvedContacts?: ResolvedContacts;
}): ContactAccessPolicyResult {
  if (input.intent.type !== "task_create") {
    return { allowed: true };
  }

  if (
    !input.currentContact.permissions.includes("task_create_self")
  ) {
    return {
      allowed: false,
      runStatus: "blocked",
      truthState: "incomplete",
      reasonCode: RUNTIME_REASON_CODES.TASK_CREATE_FORBIDDEN,
    };
  }

  if (input.resolvedContacts?.resolutionStatus === "not_found") {
    return {
      allowed: false,
      runStatus: "awaiting_clarification",
      truthState: "incomplete",
      reasonCode: RUNTIME_REASON_CODES.TARGET_CONTACT_MISSING,
    };
  }

  if (input.resolvedContacts?.resolutionStatus === "ambiguous") {
    return {
      allowed: false,
      runStatus: "awaiting_clarification",
      truthState: "incomplete",
      reasonCode: RUNTIME_REASON_CODES.TARGET_CONTACT_AMBIGUOUS,
    };
  }

  if (input.resolvedContacts?.resolutionStatus === "incomplete") {
    return {
      allowed: false,
      runStatus: "awaiting_clarification",
      truthState: "incomplete",
      reasonCode: RUNTIME_REASON_CODES.TARGET_CONTACT_INCOMPLETE,
      missingRequirements: input.resolvedContacts.missingRequirements,
    };
  }

  const target = input.resolvedContacts?.targets[0];
  if (
    target &&
    target.name.toLowerCase() !== input.currentContact.name.toLowerCase() &&
    !input.currentContact.permissions.includes("target_other_contacts")
  ) {
    return {
      allowed: false,
      runStatus: "blocked",
      truthState: "incomplete",
      reasonCode: RUNTIME_REASON_CODES.CONTACT_TARGET_FORBIDDEN,
    };
  }

  return { allowed: true };
}
