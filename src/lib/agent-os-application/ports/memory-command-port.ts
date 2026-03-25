import type { MemorySuggestion } from "@/lib/agent-os-core/contracts";

export type MemoryCommandPort = {
  writeSuggestions(input: {
    agentId: string;
    currentContactId: string;
    suggestions: MemorySuggestion[];
  }): Promise<void>;
};
