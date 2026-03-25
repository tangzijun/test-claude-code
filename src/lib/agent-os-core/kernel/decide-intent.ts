import type { RuntimeProviders } from "@/lib/agent-os-core/contracts/providers";
import type { RuntimeInput } from "@/lib/agent-os-core/contracts/runtime-input";
import type { IntentDecision } from "@/lib/agent-os-core/contracts/run";

export async function decideIntent(
  input: RuntimeInput,
  providers?: Pick<RuntimeProviders, "kernelModel">
): Promise<IntentDecision> {
  if (providers?.kernelModel) {
    const result = await providers.kernelModel.decideIntent({
      agent: {
        id: input.agent.id,
      },
      persona: {
        identity: input.persona.identity,
        responsibilities: input.persona.responsibilities,
        rulesSummary: input.persona.rulesSummary,
      },
      currentContact: {
        id: input.currentContact.id,
        name: input.currentContact.name,
        permissions: input.currentContact.permissions,
      },
      message: {
        content: input.message.content,
      },
      memory: {
        agentSummaries: input.memory.agentMemories.map((memory) => memory.summary),
        contactSummaries: input.memory.contactMemories.map((memory) => memory.summary),
      },
    });

    return {
      type: result.intentType,
      goal: result.goal,
    };
  }

  const content = input.message.content.toLowerCase();

  if (
    content.includes("send") ||
    content.includes("daily summary") ||
    content.includes("every day") ||
    content.includes("12:00")
  ) {
    return {
      type: "task_create",
      goal: input.message.content,
    };
  }

  return {
    type: "conversation",
    goal: input.message.content,
  };
}
