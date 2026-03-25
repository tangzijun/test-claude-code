import type { MemorySnapshot } from "./memory";
import type { PersonaSnapshot } from "./persona";
import type { ResolvedTargetContact } from "./contact";
import type { TaskDraft } from "./task";
import type { MemorySuggestion } from "./memory";
import type { ToolCapability } from "./tool";
import type { RunOutcome } from "./run";
import type { KernelModelPort } from "./kernel-model";

export type ContactDirectoryProvider = {
  findByName(input: {
    agentId: string;
    query: string;
  }): Promise<ResolvedTargetContact[]>;
};

export type RuntimeProviders = {
  kernelModel?: KernelModelPort;
  observability?: {
    recordRuntimeBlocked(input: {
      agentId: string;
      currentContactId: string;
      intentType: string;
      reasonCode: string;
      runStatus: "blocked" | "awaiting_clarification" | "failed";
    }): void | Promise<void>;
    recordContactResolutionOutcome(input: {
      currentContactId: string;
      intentType: string;
      resolutionStatus: string;
      targets: Array<{
        id: string;
        name: string;
      }>;
    }): void | Promise<void>;
  };
  contactDirectory?: ContactDirectoryProvider;
  runtimeContext?: {
    loadPersona(input: { agentId: string }): Promise<PersonaSnapshot>;
    loadMemories(input: {
      agentId: string;
      currentContactId: string;
    }): Promise<{
      agentMemories: MemorySnapshot[];
      contactMemories: MemorySnapshot[];
    }>;
    loadToolCapabilities(input: {
      agentId: string;
    }): Promise<ToolCapability[]>;
  };
  taskStore?: {
    createTask(input: {
      agentId: string;
      currentContactId: string;
      draft: TaskDraft;
    }): Promise<{
      taskId: string;
    }>;
  };
  runRecorder?: {
    record(input: {
      agentId: string;
      currentContactId: string;
      outcome: RunOutcome;
    }): Promise<void>;
  };
  memorySink?: {
    writeSuggestions(input: {
      agentId: string;
      currentContactId: string;
      suggestions: MemorySuggestion[];
    }): Promise<void>;
  };
};
