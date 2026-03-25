import type { MemoryScopeCode } from "./state-codes";
import type { RuntimeDraft } from "./draft";
import type { IntentDecision, TruthHint } from "./run";
import type { ContactPermissionCode } from "./contact";
import type { MemorySuggestion } from "./memory";
import type { ToolCapability } from "./tool";
import type { ExecutionResult, ResolvedContacts } from "./run";

export type KernelModelPersonaInput = {
  identity: string;
  responsibilities: string[];
  rulesSummary?: string | null;
};

export type KernelModelCurrentContactInput = {
  id: string;
  name: string;
  permissions: ContactPermissionCode[];
};

export type KernelModelMemoryInput = {
  agentSummaries: string[];
  contactSummaries: string[];
};

export type DecideIntentModelInput = {
  agent: {
    id: string;
  };
  persona: KernelModelPersonaInput;
  currentContact: KernelModelCurrentContactInput;
  message: {
    content: string;
  };
  memory: KernelModelMemoryInput;
};

export type DecideIntentModelOutput = {
  intentType: IntentDecision["type"];
  goal?: string | null;
  confidence?: number;
};

export type BuildDraftModelResolvedContactInput = {
  id: string;
  name: string;
  channels?: {
    email?: string | null;
  };
};

export type BuildDraftModelInput = {
  intent: IntentDecision;
  persona: KernelModelPersonaInput;
  currentContact: KernelModelCurrentContactInput;
  resolvedContacts?: BuildDraftModelResolvedContactInput[];
  memory: KernelModelMemoryInput;
  toolCapabilities: Array<
    Pick<ToolCapability, "code" | "purpose" | "requiredTargetFields">
  >;
};

export type BuildDraftModelOutput = {
  draft: RuntimeDraft;
  missingRequirements?: string[];
};

export type PostActionModelInput = {
  intent: IntentDecision;
  draft: Pick<RuntimeDraft, "type">;
  executionResult: Pick<
    ExecutionResult,
    | "status"
    | "summaryCode"
    | "affectedTaskId"
    | "affectedContactId"
    | "usedToolCapabilityCodes"
  >;
  currentContact: Pick<KernelModelCurrentContactInput, "id" | "name">;
};

export type PostActionModelOutput = {
  truthHint?: TruthHint;
  memorySuggestions: Array<
    Pick<MemorySuggestion, "summary" | "reasonCode"> & {
      scope: MemoryScopeCode;
      contactId?: string | null;
    }
  >;
};

export type KernelModelPort = {
  decideIntent(
    input: DecideIntentModelInput
  ): Promise<DecideIntentModelOutput>;
  buildDraft(input: BuildDraftModelInput): Promise<BuildDraftModelOutput>;
  postAction(input: PostActionModelInput): Promise<PostActionModelOutput>;
};

export function toResolvedContactModelInputs(
  resolvedContacts?: ResolvedContacts
): BuildDraftModelResolvedContactInput[] | undefined {
  if (!resolvedContacts || resolvedContacts.targets.length === 0) {
    return undefined;
  }

  return resolvedContacts.targets.map((target) => ({
    id: target.id,
    name: target.name,
  }));
}
