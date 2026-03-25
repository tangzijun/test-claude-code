import { describe, expect, it } from "bun:test";
import {
  createInMemoryAgentOsAdapterSet,
  createInMemoryAgentOsState,
} from "@/lib/agent-os-adapters/in-memory";
import { handleRunMessageStreamHttpRequest } from "@/lib/agent-os-adapters/http/run-message-stream-http-adapter";

async function readStream(response: Response): Promise<string[]> {
  const reader = response.body?.getReader();
  if (!reader) {
    return [];
  }

  const decoder = new TextDecoder();
  let text = "";
  while (true) {
    const chunk = await reader.read();
    if (chunk.done) {
      break;
    }
    text += decoder.decode(chunk.value, { stream: true });
  }

  return text
    .trim()
    .split("\n")
    .filter(Boolean);
}

describe("agent-os stream http adapter", () => {
  it("streams process and done events for a valid request", async () => {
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
    const response = await handleRunMessageStreamHttpRequest(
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
    expect(response.headers.get("Content-Type")).toContain("application/x-ndjson");

    const lines = await readStream(response);
    expect(lines).toHaveLength(2);

    const first = JSON.parse(lines[0] ?? "");
    const second = JSON.parse(lines[1] ?? "");

    expect(first).toEqual({
      type: "process",
      payload: {
        stage: "running",
      },
    });
    expect(second.type).toBe("done");
    expect(second.payload.outcome.intent.type).toBe("task_create");
  });

  it("returns 400 for blank content without creating a stream", async () => {
    const state = createInMemoryAgentOsState({
      agents: [],
      personas: {},
      contacts: {},
      toolCapabilities: {},
    });

    const adapters = createInMemoryAgentOsAdapterSet(state);
    const response = await handleRunMessageStreamHttpRequest(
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

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      ok: false,
      error: "invalid_request",
    });
  });
});
