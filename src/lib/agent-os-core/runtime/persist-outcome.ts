import type { RuntimeProviders } from "@/lib/agent-os-core/contracts/providers";
import type { RunOutcome } from "@/lib/agent-os-core/contracts/run";

export async function persistOutcome(input: {
  runtimeInput: {
    agent: { id: string };
    currentContact: { id: string };
  };
  outcome: RunOutcome;
  providers?: RuntimeProviders;
}): Promise<RunOutcome> {
  let nextOutcome = input.outcome;

  if (
    input.providers?.taskStore &&
    nextOutcome.draft.type === "task" &&
    nextOutcome.executionResult.summaryCode === "task_created"
  ) {
    const task = await input.providers.taskStore.createTask({
      agentId: input.runtimeInput.agent.id,
      currentContactId: input.runtimeInput.currentContact.id,
      draft: nextOutcome.draft.task,
    });

    nextOutcome = {
      ...nextOutcome,
      executionResult: {
        ...nextOutcome.executionResult,
        affectedTaskId: task.taskId,
      },
    };
  }

  if (input.providers?.runRecorder) {
    await input.providers.runRecorder.record({
      agentId: input.runtimeInput.agent.id,
      currentContactId: input.runtimeInput.currentContact.id,
      outcome: nextOutcome,
    });
  }

  if (
    input.providers?.memorySink &&
    nextOutcome.memorySuggestions.length > 0
  ) {
    await input.providers.memorySink.writeSuggestions({
      agentId: input.runtimeInput.agent.id,
      currentContactId: input.runtimeInput.currentContact.id,
      suggestions: nextOutcome.memorySuggestions,
    });
  }

  return nextOutcome;
}
