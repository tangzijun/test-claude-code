import type {
  AgentSnapshot,
  CurrentContactSnapshot,
  MemorySnapshot,
  MemorySuggestion,
  PersonaSnapshot,
  ResolvedTargetContact,
  RunOutcome,
  TaskDraft,
  ToolCapability,
} from "@/lib/agent-os-core/contracts";
import type {
  ContactDirectoryPort,
} from "@/lib/agent-os-application/ports/contact-directory-port";
import type { MessageRecordPort } from "@/lib/agent-os-application/ports/message-record-port";
import type { MessageQueryPort } from "@/lib/agent-os-application/ports/message-query-port";
import type { MemoryCommandPort } from "@/lib/agent-os-application/ports/memory-command-port";
import type { RunRecordPort } from "@/lib/agent-os-application/ports/run-record-port";
import type { RuntimeContextPort } from "@/lib/agent-os-application/ports/runtime-context-port";
import type { TaskCommandPort } from "@/lib/agent-os-application/ports/task-command-port";

type InMemoryContactRecord = CurrentContactSnapshot & {
  channels?: ResolvedTargetContact["channels"];
};

type InMemoryTaskRecord = {
  id: string;
  agentId: string;
  currentContactId: string;
  goal: string;
  targetContactId?: string | null;
};

type InMemoryMessageRecord = {
  agentId: string;
  contactId: string;
  role: "user" | "system";
  content: string;
};

export type InMemoryAgentOsState = {
  agents: AgentSnapshot[];
  personas: Record<string, PersonaSnapshot>;
  contacts: Record<string, InMemoryContactRecord[]>;
  toolCapabilities: Record<string, ToolCapability[]>;
  memories: MemorySuggestion[];
  runs: RunOutcome[];
  tasks: InMemoryTaskRecord[];
  messages: InMemoryMessageRecord[];
};

export function createInMemoryAgentOsState(input: {
  agents: AgentSnapshot[];
  personas: Record<string, PersonaSnapshot>;
  contacts: Record<string, InMemoryContactRecord[]>;
  toolCapabilities: Record<string, ToolCapability[]>;
}): InMemoryAgentOsState {
  return {
    agents: input.agents,
    personas: input.personas,
    contacts: input.contacts,
    toolCapabilities: input.toolCapabilities,
    memories: [],
    runs: [],
    tasks: [],
    messages: [],
  };
}

function requireAgent(
  state: InMemoryAgentOsState,
  agentId: string
): AgentSnapshot {
  const agent = state.agents.find((item) => item.id === agentId);
  if (!agent) {
    throw new Error(`Unknown agent: ${agentId}`);
  }
  return agent;
}

function requireContact(
  state: InMemoryAgentOsState,
  agentId: string,
  contactId: string
): InMemoryContactRecord {
  const contact = state.contacts[agentId]?.find((item) => item.id === contactId);
  if (!contact) {
    throw new Error(`Unknown contact: ${contactId}`);
  }
  return contact;
}

export function createInMemoryAgentOsAdapterSet(state: InMemoryAgentOsState): {
  runtimeContext: RuntimeContextPort;
  contactDirectory: ContactDirectoryPort;
  taskCommand: TaskCommandPort;
  runRecord: RunRecordPort;
  memoryCommand: MemoryCommandPort;
  messageRecord: MessageRecordPort;
  messageQuery: MessageQueryPort;
} {
  return {
    runtimeContext: {
      async loadAgent({ agentId }) {
        return requireAgent(state, agentId);
      },
      async loadPersona({ agentId }) {
        const persona = state.personas[agentId];
        if (!persona) {
          throw new Error(`Unknown persona for agent: ${agentId}`);
        }
        return persona;
      },
      async loadCurrentContact({ agentId, contactId }) {
        return requireContact(state, agentId, contactId);
      },
      async loadMemories({
        currentContactId,
      }): Promise<{
        agentMemories: MemorySnapshot[];
        contactMemories: MemorySnapshot[];
      }> {
        return {
          agentMemories: [],
          contactMemories: state.memories
            .filter((item) => item.contactId === currentContactId)
            .map((item, index) => ({
              id: `memory_${index + 1}`,
              scope: item.scope,
              contactId: item.contactId,
              summary: item.summary,
              sourceType: "memory_sink",
              createdAt: new Date(0).toISOString(),
            })),
        };
      },
      async loadToolCapabilities({ agentId }) {
        return state.toolCapabilities[agentId] ?? [];
      },
    },
    contactDirectory: {
      async findByName({ agentId, query }) {
        return (state.contacts[agentId] ?? [])
          .filter((contact) => contact.name.toLowerCase() === query.toLowerCase())
          .map((contact) => ({
            id: contact.id,
            name: contact.name,
            status: contact.status,
            channels: contact.channels ?? {},
            metadata: contact.metadata,
          }));
      },
    },
    taskCommand: {
      async createTask(input: {
        agentId: string;
        currentContactId: string;
        draft: TaskDraft;
      }) {
        const taskId = `task_${state.tasks.length + 1}`;
        state.tasks.push({
          id: taskId,
          agentId: input.agentId,
          currentContactId: input.currentContactId,
          goal: input.draft.goal,
          targetContactId: input.draft.targetContactId,
        });
        return { taskId };
      },
    },
    runRecord: {
      async record(input: {
        agentId: string;
        currentContactId: string;
        outcome: RunOutcome;
      }) {
        state.runs.push(input.outcome);
      },
    },
    memoryCommand: {
      async writeSuggestions(input: {
        agentId: string;
        currentContactId: string;
        suggestions: MemorySuggestion[];
      }) {
        state.memories.push(...input.suggestions);
      },
    },
    messageRecord: {
      async recordInteraction(input) {
        state.messages.push({
          agentId: input.agentId,
          contactId: input.currentContactId,
          role: "user",
          content: input.userMessage.content,
        });
        state.messages.push({
          agentId: input.agentId,
          contactId: input.currentContactId,
          role: "system",
          content: input.outcome.truth.reasonCode,
        });
      },
    },
    messageQuery: {
      async listMessages(input) {
        return state.messages
          .filter(
            (message) =>
              message.agentId === input.agentId &&
              message.contactId === input.currentContactId
          )
          .map((message) => ({
            role: message.role,
            content: message.content,
            messageType: message.role === "user" ? "text" : "run_outcome",
          }));
      },
    },
  };
}
