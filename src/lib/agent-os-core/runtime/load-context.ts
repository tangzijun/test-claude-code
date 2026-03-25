import type { RuntimeProviders } from "@/lib/agent-os-core/contracts/providers";
import type { RuntimeInput } from "@/lib/agent-os-core/contracts/runtime-input";

function isPersonaMissing(input: RuntimeInput): boolean {
  return (
    input.persona.identity.trim().length === 0 &&
    input.persona.responsibilities.length === 0 &&
    input.persona.focusAreas.length === 0
  );
}

export async function loadContext(
  input: RuntimeInput,
  providers?: RuntimeProviders
): Promise<RuntimeInput> {
  const nextInput: RuntimeInput = {
    ...input,
    memory: {
      agentMemories: [...input.memory.agentMemories],
      contactMemories: [...input.memory.contactMemories],
    },
    toolCapabilities: [...input.toolCapabilities],
  };

  if (providers?.runtimeContext && isPersonaMissing(nextInput)) {
    nextInput.persona = await providers.runtimeContext.loadPersona({
      agentId: nextInput.agent.id,
    });
  }

  if (
    providers?.runtimeContext &&
    nextInput.memory.agentMemories.length === 0 &&
    nextInput.memory.contactMemories.length === 0
  ) {
    nextInput.memory = await providers.runtimeContext.loadMemories({
      agentId: nextInput.agent.id,
      currentContactId: nextInput.currentContact.id,
    });
  }

  if (
    providers?.runtimeContext &&
    nextInput.toolCapabilities.length === 0
  ) {
    nextInput.toolCapabilities =
      await providers.runtimeContext.loadToolCapabilities({
        agentId: nextInput.agent.id,
      });
  }

  return nextInput;
}
