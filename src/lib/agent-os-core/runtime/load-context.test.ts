import { describe, expect, it } from "bun:test";
import { loadContext } from "@/lib/agent-os-core/runtime/load-context";
import type { RuntimeInput } from "@/lib/agent-os-core/contracts/runtime-input";

const baseInput: RuntimeInput = {
  agent: {
    id: "agent_1",
    status: "active",
    defaultToolCapabilityIds: [],
  },
  persona: {
    identity: "",
    responsibilities: [],
    focusAreas: [],
  },
  currentContact: {
    id: "contact_me",
    name: "Alice",
    status: "active",
    permissions: ["chat_use_self", "task_create_self"],
  },
  message: {
    content: "hello",
  },
  memory: {
    agentMemories: [],
    contactMemories: [],
  },
  toolCapabilities: [],
  trigger: {
    type: "message",
  },
};

describe("agent-os-core load context", () => {
  it("loads missing persona, memory, and capabilities from runtime context providers", async () => {
    const result = await loadContext(baseInput, {
      runtimeContext: {
        async loadPersona() {
          return {
            identity: "Loaded Persona",
            responsibilities: ["Loaded responsibility"],
            focusAreas: ["Loaded focus area"],
          };
        },
        async loadMemories() {
          return {
            agentMemories: [
              {
                id: "memory_agent_1",
                scope: "agent",
                summary: "Agent memory",
                sourceType: "seed",
                createdAt: "2026-03-25T00:00:00.000Z",
              },
            ],
            contactMemories: [
              {
                id: "memory_contact_1",
                scope: "contact",
                contactId: "contact_me",
                summary: "Contact memory",
                sourceType: "seed",
                createdAt: "2026-03-25T00:00:00.000Z",
              },
            ],
          };
        },
        async loadToolCapabilities() {
          return [
            {
              id: "tool_1",
              code: "deliver_email",
              kind: "deliver",
              purpose: "Deliver email",
            },
          ];
        },
      },
    });

    expect(result.persona.identity).toBe("Loaded Persona");
    expect(result.memory.agentMemories).toHaveLength(1);
    expect(result.memory.contactMemories).toHaveLength(1);
    expect(result.toolCapabilities).toEqual([
      {
        id: "tool_1",
        code: "deliver_email",
        kind: "deliver",
        purpose: "Deliver email",
      },
    ]);
  });
});
