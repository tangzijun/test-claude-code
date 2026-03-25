import type { AgentSnapshot } from "./agent";
import type { CurrentContactSnapshot } from "./contact";
import type { MemorySnapshot } from "./memory";
import type { PersonaSnapshot } from "./persona";
import type { ToolCapability } from "./tool";

export type RuntimeTrigger =
  | { type: "message" }
  | { type: "task" }
  | { type: "event" };

export type IncomingMessage = {
  content: string;
};

export type RuntimeInput = {
  agent: AgentSnapshot;
  persona: PersonaSnapshot;
  currentContact: CurrentContactSnapshot;
  message: IncomingMessage;
  memory: {
    agentMemories: MemorySnapshot[];
    contactMemories: MemorySnapshot[];
  };
  toolCapabilities: ToolCapability[];
  trigger: RuntimeTrigger;
};
