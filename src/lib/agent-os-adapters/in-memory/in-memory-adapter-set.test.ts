import { describe, expect, it } from "bun:test";
import { runMessageInteraction } from "@/lib/agent-os-application";
import {
  createInMemoryAgentOsAdapterSet,
  createInMemoryAgentOsState,
} from "@/lib/agent-os-adapters/in-memory";

describe("agent-os in-memory adapter set", () => {
  it("runs a message interaction end-to-end against in-memory state", async () => {
    const state = createInMemoryAgentOsState({
      agents: [
        {
          id: "agent_1",
          status: "active",
          defaultToolCapabilityIds: [],
        },
      ],
      personas: {
        agent_1: {
          identity: "Operations Assistant",
          responsibilities: ["Track updates"],
          focusAreas: ["Operations"],
        },
      },
      contacts: {
        agent_1: [
          {
            id: "contact_alice",
            name: "Alice",
            status: "active",
            permissions: ["chat_use_self", "task_create_self"],
            channels: {
              email: "alice@example.com",
            },
          },
        ],
      },
      toolCapabilities: {
        agent_1: [],
      },
    });

    const adapters = createInMemoryAgentOsAdapterSet(state);

    const result = await runMessageInteraction(
      {
        agentId: "agent_1",
        currentContactId: "contact_alice",
        message: {
          content: "send the daily summary to Alice at 12:00",
        },
      },
      adapters
    );

    expect(result.outcome.intent.type).toBe("task_create");
    expect(state.tasks).toHaveLength(1);
    expect(state.tasks[0]?.goal).toBe("send the daily summary to Alice at 12:00");
    expect(state.runs).toHaveLength(1);
    expect(state.memories).toHaveLength(1);
    expect(state.messages).toHaveLength(2);
    expect(state.messages[0]).toEqual({
      agentId: "agent_1",
      contactId: "contact_alice",
      role: "user",
      content: "send the daily summary to Alice at 12:00",
    });
    expect(state.messages[1]?.role).toBe("system");
  });

  it("does not create a task when the current contact is not allowed to target other contacts", async () => {
    const state = createInMemoryAgentOsState({
      agents: [
        {
          id: "agent_1",
          status: "active",
          defaultToolCapabilityIds: [],
        },
      ],
      personas: {
        agent_1: {
          identity: "Operations Assistant",
          responsibilities: ["Track updates"],
          focusAreas: ["Operations"],
        },
      },
      contacts: {
        agent_1: [
          {
            id: "contact_alice",
            name: "Alice",
            status: "active",
            permissions: ["chat_use_self", "task_create_self"],
            channels: {
              email: "alice@example.com",
            },
          },
          {
            id: "contact_bob",
            name: "Bob",
            status: "active",
            permissions: ["chat_use_self"],
            channels: {
              email: "bob@example.com",
            },
          },
        ],
      },
      toolCapabilities: {
        agent_1: [],
      },
    });

    const adapters = createInMemoryAgentOsAdapterSet(state);

    const result = await runMessageInteraction(
      {
        agentId: "agent_1",
        currentContactId: "contact_alice",
        message: {
          content: "send the daily summary to Bob at 12:00",
        },
      },
      adapters
    );

    expect(result.outcome.executionResult.status).toBe("blocked");
    expect(result.outcome.truth.reasonCode).toBe("contact_target_forbidden");
    expect(state.tasks).toHaveLength(0);
    expect(state.runs).toHaveLength(1);
  });
});
