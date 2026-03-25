import { afterEach, beforeEach, describe, expect, it, mock } from "bun:test";

const handleRunMessageHttpRequest = mock(async () => ({
  status: 200 as const,
  body: {
    ok: true as const,
    outcome: {
      truth: {
        state: "understood",
      },
    },
  },
}));

const handleListMessageHttpRequest = mock(async () => ({
  status: 200 as const,
  body: {
    ok: true as const,
    messages: [
      {
        role: "user",
        content: "hello",
        messageType: "text",
      },
    ],
  },
}));

const handleRunMessageStreamHttpRequest = mock(async () =>
  new Response("{}", {
    status: 200,
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
    },
  })
);

const authorizeAgentApiKeyRequest = mock(async () => ({
  ok: true as const,
}));
const invalidRequestResponse = mock(() =>
  Response.json(
    {
      ok: false as const,
      error: "invalid_request" as const,
    },
    { status: 400 }
  )
);
const createConsoleAgentOsObservabilityAdapter = mock(() => ({
  recordKernelModelFallback: mock(() => undefined),
}));

const createDrizzleAgentOsAdapterSet = mock(() => ({
  runtimeContext: {},
  contactDirectory: {},
  taskCommand: {},
  runRecord: {},
  memoryCommand: {},
}));

mock.module("@/lib/agent-os-adapters", () => ({
  authorizeAgentApiKeyRequest,
  handleRunMessageHttpRequest,
  handleListMessageHttpRequest,
  handleRunMessageStreamHttpRequest,
  createDrizzleAgentOsAdapterSet,
  createConsoleAgentOsObservabilityAdapter,
  invalidRequestResponse,
}));

const routeModulePromise = import("./route");

describe("agent os message route", () => {
  beforeEach(() => {
    handleRunMessageHttpRequest.mockReset();
    handleRunMessageHttpRequest.mockResolvedValue({
      status: 200,
      body: {
        ok: true,
        outcome: {
          truth: {
            state: "understood",
          },
        },
      },
    });
    handleListMessageHttpRequest.mockReset();
    handleListMessageHttpRequest.mockResolvedValue({
      status: 200,
      body: {
        ok: true,
        messages: [
          {
            role: "user",
            content: "hello",
            messageType: "text",
          },
        ],
      },
    });
    authorizeAgentApiKeyRequest.mockReset();
    authorizeAgentApiKeyRequest.mockResolvedValue({
      ok: true,
    });
    createDrizzleAgentOsAdapterSet.mockClear();
    createConsoleAgentOsObservabilityAdapter.mockClear();
  });

  afterEach(() => {
    createDrizzleAgentOsAdapterSet.mockClear();
  });

  it("delegates valid requests to the http adapter with drizzle-backed deps", async () => {
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost/api/agent-os/agents/agent_1/contacts/contact_1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          content: "send the daily summary to Boss at 12:00",
        }),
      }),
      {
        params: Promise.resolve({
          agentId: "agent_1",
          contactId: "contact_1",
        }),
      } as never
    );

    expect(authorizeAgentApiKeyRequest).toHaveBeenCalledTimes(1);
    expect(createConsoleAgentOsObservabilityAdapter).toHaveBeenCalledTimes(1);
    expect(createDrizzleAgentOsAdapterSet).toHaveBeenCalledTimes(1);
    expect(createDrizzleAgentOsAdapterSet.mock.calls[0]?.[1]).toEqual({
      observability: createConsoleAgentOsObservabilityAdapter.mock.results[0]?.value,
    });
    expect(handleRunMessageHttpRequest).toHaveBeenCalledTimes(1);
    expect(handleRunMessageHttpRequest.mock.calls[0]?.[0]).toEqual({
      params: {
        agentId: "agent_1",
        contactId: "contact_1",
      },
      body: {
        content: "send the daily summary to Boss at 12:00",
      },
    });
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      ok: true,
      outcome: {
        truth: {
          state: "understood",
        },
      },
    });
  });

  it("returns bad request when the payload is invalid json", async () => {
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost/api/agent-os/agents/agent_1/contacts/contact_1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: "{invalid",
      }),
      {
        params: Promise.resolve({
          agentId: "agent_1",
          contactId: "contact_1",
        }),
      } as never
    );

    expect(handleRunMessageHttpRequest).not.toHaveBeenCalled();
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      ok: false,
      error: "invalid_request",
    });
  });

  it("rejects requests when api key auth fails", async () => {
    authorizeAgentApiKeyRequest.mockResolvedValueOnce({
      ok: false,
      status: 401,
      body: {
        ok: false,
        error: "unauthorized",
      },
    });

    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost/api/agent-os/agents/agent_1/contacts/contact_1/messages", {
        method: "POST",
        headers: {
          authorization: "Bearer invalid",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          content: "hello",
        }),
      }),
      {
        params: Promise.resolve({
          agentId: "agent_1",
          contactId: "contact_1",
        }),
      } as never
    );

    expect(createDrizzleAgentOsAdapterSet).not.toHaveBeenCalled();
    expect(handleRunMessageHttpRequest).not.toHaveBeenCalled();
    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      ok: false,
      error: "unauthorized",
    });
  });

  it("delegates GET requests to the list http adapter with drizzle-backed deps", async () => {
    const { GET } = await routeModulePromise;

    const response = await GET(
      new Request("http://localhost/api/agent-os/agents/agent_1/contacts/contact_1/messages", {
        headers: {
          authorization: "Bearer valid",
        },
      }),
      {
        params: Promise.resolve({
          agentId: "agent_1",
          contactId: "contact_1",
        }),
      } as never
    );

    expect(createDrizzleAgentOsAdapterSet).toHaveBeenCalledTimes(1);
    expect(createConsoleAgentOsObservabilityAdapter).toHaveBeenCalledTimes(1);
    expect(handleListMessageHttpRequest).toHaveBeenCalledTimes(1);
    expect(handleListMessageHttpRequest.mock.calls[0]?.[0]).toEqual({
      params: {
        agentId: "agent_1",
        contactId: "contact_1",
      },
    });
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      ok: true,
      messages: [
        {
          role: "user",
          content: "hello",
          messageType: "text",
        },
      ],
    });
  });
});
