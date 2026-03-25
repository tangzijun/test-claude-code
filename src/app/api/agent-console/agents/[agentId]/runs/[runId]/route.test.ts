import { beforeEach, describe, expect, it, mock } from "bun:test";

let currentUser: { id: string } | null = { id: "user_1" };
const listManageableAgents = mock(async () => []);
const getAgentWorkspaceShell = mock(async () => null);
const listAgentContacts = mock(async () => ({ items: [], selected: null, pageInfo: { total: 0, limit: 20, offset: 0 } }));
const listAgentTasks = mock(async () => ({ items: [], selected: null, pageInfo: { total: 0, limit: 20, offset: 0 } }));
const listAgentRuns = mock(async () => ({ items: [], selected: null, pageInfo: { total: 0, limit: 20, offset: 0 } }));
const getAgentRunDetails = mock(async () => ({
  id: "run_1",
  outcome: {
    truthState: "created",
    reasonCode: "task_created",
    summary: "Task created",
  },
  execution: {
    status: "completed",
    summaryCode: "task_created",
  },
  memory: {
    suggestions: [],
  },
  audit: {
    events: [],
  },
}));

mock.module("@/lib/auth-server", () => ({
  getUser: mock(async () => currentUser),
}));

mock.module("@/lib/agent-os-management-application", () => ({
  listManageableAgents,
  getAgentWorkspaceShell,
  listAgentContacts,
  listAgentTasks,
  listAgentRuns,
  getAgentRunDetails,
}));

mock.module("@/lib/agent-os-adapters/persistence/drizzle", () => ({
  createDrizzleAgentOsManagementQueryAdapter: mock(() => ({})),
  createDrizzleAgentApiKeyAdapter: mock(() => ({
    canManageAgent: mock(async () => true),
  })),
}));

const routeModulePromise = import("./route");

describe("agent console run details route", () => {
  beforeEach(() => {
    currentUser = { id: "user_1" };
  });

  it("returns run detail data", async () => {
    const { GET } = await routeModulePromise;
    const response = await GET(new Request("http://localhost"), {
      params: Promise.resolve({ agentId: "agent_1", runId: "run_1" }),
    } as never);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      ok: true,
      item: expect.objectContaining({
        id: "run_1",
      }),
    });
  });
});
