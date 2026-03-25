import { buildDraft, decideIntent, postAction } from "@/lib/agent-os-core/kernel";
import type { RuntimeProviders } from "@/lib/agent-os-core/contracts/providers";
import type { RuntimeInput } from "@/lib/agent-os-core/contracts/runtime-input";
import type { RuntimeOutput } from "@/lib/agent-os-core/contracts/runtime-output";
import { emitOutcome } from "./emit-outcome";
import { enforcePolicy } from "./enforce-policy";
import { execute } from "./execute";
import { loadContext } from "./load-context";
import { persistOutcome } from "./persist-outcome";
import { renderTruth } from "./render-truth";
import { resolveContacts } from "./resolve-contacts";

export async function runAgentOsRuntime(
  input: RuntimeInput,
  providers?: RuntimeProviders
): Promise<RuntimeOutput> {
  const runtimeInput = await loadContext(input, providers);
  const intent = await decideIntent(runtimeInput, providers);
  const resolvedContacts = await resolveContacts({
    runtimeInput,
    intent,
    providers,
  });
  if (resolvedContacts?.resolutionStatus) {
    await providers?.observability?.recordContactResolutionOutcome({
      currentContactId: runtimeInput.currentContact.id,
      intentType: intent.type,
      resolutionStatus: resolvedContacts.resolutionStatus,
      targets: resolvedContacts.targets,
    });
  }
  const policyResult = await enforcePolicy({
    runtimeInput,
    intent,
    resolvedContacts,
  });
  if (!policyResult.allowed && policyResult.runStatus && policyResult.reasonCode) {
    await providers?.observability?.recordRuntimeBlocked({
      agentId: runtimeInput.agent.id,
      currentContactId: runtimeInput.currentContact.id,
      intentType: intent.type,
      reasonCode: policyResult.reasonCode,
      runStatus: policyResult.runStatus,
    });
  }
  const draft = await buildDraft({
    runtimeInput,
    intent,
    resolvedContacts,
    providers,
  });
  const executionResult = await execute({
    runtimeInput,
    intent,
    draft,
    resolvedContacts,
    policyResult,
  });
  const postActionResult = await postAction({
    runtimeInput,
    intent,
    draft,
    executionResult,
    providers,
  });
  const truth = renderTruth({
    policyResult,
    executionResult,
    truthHint: postActionResult.truthHint,
  });

  const outcome = emitOutcome({
    intent,
    resolvedContacts,
    draft,
    executionResult,
    truth,
    memorySuggestions: postActionResult.memorySuggestions,
  });

  return persistOutcome({
    runtimeInput,
    outcome,
    providers,
  });
}
