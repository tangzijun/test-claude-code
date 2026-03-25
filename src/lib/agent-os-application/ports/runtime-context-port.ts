import type {
  AgentSnapshot,
  CurrentContactSnapshot,
  MemorySnapshot,
  PersonaSnapshot,
  ToolCapability,
} from "@/lib/agent-os-core/contracts";

export type RuntimeContextPort = {
  loadAgent(input: { agentId: string }): Promise<AgentSnapshot>;
  loadPersona(input: { agentId: string }): Promise<PersonaSnapshot>;
  loadCurrentContact(input: {
    agentId: string;
    contactId: string;
  }): Promise<CurrentContactSnapshot>;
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
