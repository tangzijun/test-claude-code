import { beforeEach, describe, expect, it, mock } from "bun:test";

const authorizeAgentApiKeyRequest = mock(async () => ({
  ok: true as const,
}));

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
    messages: [],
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
  messageRecord: {},
  messageQuery: {},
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

describe("agent os stream message route", () => {
  beforeEach(() => {
    authorizeAgentApiKeyRequest.mockReset();
    authorizeAgentApiKeyRequest.mockResolvedValue({
      ok: true,
    });
    handleRunMessageStreamHttpRequest.mockReset();
    handleRunMessageStreamHttpRequest.mockResolvedValue(
      new Response("{}", {
        status: 200,
        headers: {
          "Content-Type": "application/x-ndjson; charset=utf-8",
        },
      })
    );
    createDrizzleAgentOsAdapterSet.mockClear();
    createConsoleAgentOsObservabilityAdapter.mockClear();
  });

  it("delegates valid requests to the stream http adapter", async () => {
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost/api/agent-os/agents/agent_1/contacts/contact_1/messages/stream", {
        method: "POST",
        headers: {
          authorization: "Bearer valid",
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

    expect(authorizeAgentApiKeyRequest).toHaveBeenCalledTimes(1);
    expect(createConsoleAgentOsObservabilityAdapter).toHaveBeenCalledTimes(1);
    expect(createDrizzleAgentOsAdapterSet).toHaveBeenCalledTimes(1);
    expect(createDrizzleAgentOsAdapterSet.mock.calls[0]?.[1]).toEqual({
      observability: createConsoleAgentOsObservabilityAdapter.mock.results[0]?.value,
    });
    expect(handleRunMessageStreamHttpRequest).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain("application/x-ndjson");
  });

  it("rejects unauthorized stream requests", async () => {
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
      new Request("http://localhost/api/agent-os/agents/agent_1/contacts/contact_1/messages/stream", {
        method: "POST",
        headers: {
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

    expect(handleRunMessageStreamHttpRequest).not.toHaveBeenCalled();
    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      ok: false,
      error: "unauthorized",
    });
  });

  it("returns bad request when the stream payload is invalid json", async () => {
    const { POST } = await routeModulePromise;
    const response = await POST(
      new Request("http://localhost/api/agent-os/agents/agent_1/contacts/contact_1/messages/stream", {
        method: "POST",
        headers: {
          authorization: "Bearer valid",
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

    expect(handleRunMessageStreamHttpRequest).not.toHaveBeenCalled();
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      ok: false,
      error: "invalid_request",
    });
  });
});
