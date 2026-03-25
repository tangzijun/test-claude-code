import { runAgentOsRuntime } from "@/lib/agent-os-core/runtime";
import type {
  KernelModelPort,
  RunOutcome,
  RuntimeInput,
} from "@/lib/agent-os-core/contracts";
import { mapToRuntimeInput } from "@/lib/agent-os-application/mappers/runtime-input-mapper";
import type { ContactDirectoryPort } from "@/lib/agent-os-application/ports/contact-directory-port";
import type { MessageRecordPort } from "@/lib/agent-os-application/ports/message-record-port";
import type { MemoryCommandPort } from "@/lib/agent-os-application/ports/memory-command-port";
import type { RunRecordPort } from "@/lib/agent-os-application/ports/run-record-port";
import type { RuntimeContextPort } from "@/lib/agent-os-application/ports/runtime-context-port";
import type { TaskCommandPort } from "@/lib/agent-os-application/ports/task-command-port";

export type RunMessageInteractionInput = {
  agentId: string;
  currentContactId: string;
  message: {
    content: string;
  };
};

export type RunMessageInteractionResult = {
  outcome: RunOutcome;
};

export type RunMessageInteractionDeps = {
  runtimeContext: RuntimeContextPort;
  contactDirectory: ContactDirectoryPort;
  kernelModel?: KernelModelPort;
  taskCommand: TaskCommandPort;
  runRecord: RunRecordPort;
  memoryCommand: MemoryCommandPort;
  messageRecord: MessageRecordPort;
};

export async function runMessageInteraction(
  input: RunMessageInteractionInput,
  deps: RunMessageInteractionDeps
): Promise<RunMessageInteractionResult> {
  const agent = await deps.runtimeContext.loadAgent({
    agentId: input.agentId,
  });
  const persona = await deps.runtimeContext.loadPersona({
    agentId: input.agentId,
  });
  const currentContact = await deps.runtimeContext.loadCurrentContact({
    agentId: input.agentId,
    contactId: input.currentContactId,
  });
  const memory = await deps.runtimeContext.loadMemories({
    agentId: input.agentId,
    currentContactId: input.currentContactId,
  });
  const toolCapabilities = await deps.runtimeContext.loadToolCapabilities({
    agentId: input.agentId,
  });

  const runtimeInput: RuntimeInput = mapToRuntimeInput({
    agent,
    persona,
    currentContact,
    message: input.message,
    memory,
    toolCapabilities,
    trigger: { type: "message" },
  });

  const outcome = await runAgentOsRuntime(runtimeInput, {
    kernelModel: deps.kernelModel,
    contactDirectory: deps.contactDirectory,
    taskStore: {
      createTask: deps.taskCommand.createTask,
    },
    runRecorder: {
      record: deps.runRecord.record,
    },
    memorySink: {
      writeSuggestions: deps.memoryCommand.writeSuggestions,
    },
  });

  await deps.messageRecord.recordInteraction({
    agentId: input.agentId,
    currentContactId: input.currentContactId,
    userMessage: input.message,
    outcome,
  });

  return { outcome };
}
