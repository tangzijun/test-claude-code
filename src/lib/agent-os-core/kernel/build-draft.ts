import type { RuntimeProviders } from "@/lib/agent-os-core/contracts/providers";
import type { RuntimeDraft } from "@/lib/agent-os-core/contracts/draft";
import type { RuntimeInput } from "@/lib/agent-os-core/contracts/runtime-input";
import type { IntentDecision, ResolvedContacts } from "@/lib/agent-os-core/contracts/run";
import { toResolvedContactModelInputs } from "@/lib/agent-os-core/contracts/kernel-model";

export async function buildDraft(input: {
  runtimeInput: RuntimeInput;
  intent: IntentDecision;
  resolvedContacts?: ResolvedContacts;
  providers?: Pick<RuntimeProviders, "kernelModel">;
}): Promise<RuntimeDraft> {
  if (input.providers?.kernelModel) {
    const result = await input.providers.kernelModel.buildDraft({
      intent: input.intent,
      persona: {
        identity: input.runtimeInput.persona.identity,
        responsibilities: input.runtimeInput.persona.responsibilities,
        rulesSummary: input.runtimeInput.persona.rulesSummary,
      },
      currentContact: {
        id: input.runtimeInput.currentContact.id,
        name: input.runtimeInput.currentContact.name,
        permissions: input.runtimeInput.currentContact.permissions,
      },
      resolvedContacts: toResolvedContactModelInputs(input.resolvedContacts),
      memory: {
        agentSummaries: input.runtimeInput.memory.agentMemories.map(
          (memory) => memory.summary
        ),
        contactSummaries: input.runtimeInput.memory.contactMemories.map(
          (memory) => memory.summary
        ),
      },
      toolCapabilities: input.runtimeInput.toolCapabilities.map((toolCapability) => ({
        code: toolCapability.code,
        purpose: toolCapability.purpose,
        requiredTargetFields: toolCapability.requiredTargetFields,
      })),
    });

    return result.draft;
  }

  if (input.intent.type !== "task_create") {
    return { type: "none" };
  }

  return {
    type: "task",
    task: {
      goal: input.intent.goal ?? input.runtimeInput.message.content,
      targetContactId: input.resolvedContacts?.targets[0]?.id ?? null,
      requiredToolCapabilityCodes: [],
    },
  };
}
