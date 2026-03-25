import { describe, expect, it } from "bun:test";
import {
  createInMemoryAgentOsAdapterSet,
  createInMemoryAgentOsState,
} from "@/lib/agent-os-adapters/in-memory";
import {
  handleListMessageHttpRequest,
  handleRunMessageHttpRequest,
} from "@/lib/agent-os-adapters/http/run-message-http-adapter";

describe("agent-os http adapter", () => {
  it("maps a valid request into a successful response", async () => {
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

    const response = await handleRunMessageHttpRequest(
      {
        params: {
          agentId: "agent_1",
          contactId: "contact_alice",
        },
        body: {
          content: "send the daily summary to Alice at 12:00",
        },
      },
      adapters
    );

    expect(response.status).toBe(200);
    expect(response.body.ok).toBe(true);
    expect(response.body.outcome.intent.type).toBe("task_create");
    expect(response.body.outcome.executionResult.affectedTaskId).toBe("task_1");
  });

  it("returns 400 when content is missing", async () => {
    const state = createInMemoryAgentOsState({
      agents: [],
      personas: {},
      contacts: {},
      toolCapabilities: {},
    });

    const adapters = createInMemoryAgentOsAdapterSet(state);

    const response = await handleRunMessageHttpRequest(
      {
        params: {
          agentId: "agent_1",
          contactId: "contact_alice",
        },
        body: {
          content: "   ",
        },
      },
      adapters
    );

    expect(response).toEqual({
      status: 400,
      body: {
        ok: false,
        error: "invalid_request",
      },
    });
  });

  it("lists message history for a contact", async () => {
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

    await handleRunMessageHttpRequest(
      {
        params: {
          agentId: "agent_1",
          contactId: "contact_alice",
        },
        body: {
          content: "send the daily summary to Alice at 12:00",
        },
      },
      adapters
    );

    const response = await handleListMessageHttpRequest(
      {
        params: {
          agentId: "agent_1",
          contactId: "contact_alice",
        },
      },
      adapters
    );

    expect(response.status).toBe(200);
    expect(response.body.ok).toBe(true);
    expect(response.body.messages).toHaveLength(2);
    expect(response.body.messages[0]).toEqual({
      role: "user",
      content: "send the daily summary to Alice at 12:00",
      messageType: "text",
    });
  });
});
