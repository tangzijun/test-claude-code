import { beforeEach, describe, expect, it, mock } from "bun:test";
import { createDrizzleAgentOsManagementQueryAdapter } from "./agent-os-management-query-drizzle-adapter";

const selectResults: unknown[][] = [];

function createSelectChain(result: unknown[]) {
  const chain = {
    from: mock(() => chain),
    innerJoin: mock(() => chain),
    leftJoin: mock(() => chain),
    where: mock(() => chain),
    groupBy: mock(() => chain),
    orderBy: mock(() => chain),
    limit: mock(async () => result),
    then: (resolve: (value: unknown[]) => unknown) => Promise.resolve(resolve(result)),
  };

  return chain;
}

const select = mock(() => createSelectChain(selectResults.shift() ?? []));

function createAdapter() {
  return createDrizzleAgentOsManagementQueryAdapter({
    select,
  } as never);
}

describe("drizzle agent os management query adapter", () => {
  beforeEach(() => {
    selectResults.length = 0;
    select.mockClear();
  });

  it("lists manageable agent cards with counts and last activity", async () => {
    selectResults.push(
      [{ agentId: "agent_1" }, { agentId: "agent_2" }],
      [
        {
          id: "agent_1",
          name: "Operations Assistant",
          status: "active",
          summary: "Handles daily summaries",
        },
        {
          id: "agent_2",
          name: "Support Assistant",
          status: "paused",
          summary: null,
        },
      ],
      [
        { agentId: "agent_1", count: 24 },
        { agentId: "agent_2", count: 3 },
      ],
      [
        { agentId: "agent_1", count: 3 },
        { agentId: "agent_2", count: 1 },
      ],
      [
        { agentId: "agent_1", lastActivityAt: new Date("2026-03-26T00:00:00.000Z") },
        { agentId: "agent_2", lastActivityAt: null },
      ]
    );

    const adapter = createAdapter();
    const rows = await adapter.listManageableAgents({ userId: "user_1" });

    expect(rows).toEqual([
      expect.objectContaining({
        id: "agent_1",
        contactCount: 24,
        taskCount: 3,
      }),
      expect.objectContaining({
        id: "agent_2",
        contactCount: 3,
        taskCount: 1,
      }),
    ]);
  });

  it("returns a workspace shell summary for a single agent", async () => {
    selectResults.push([
      {
        id: "agent_1",
        name: "Operations Assistant",
        status: "active",
        summary: "Handles daily summaries",
      },
    ]);

    const adapter = createAdapter();
    const row = await adapter.getAgentWorkspaceShell({
      agentId: "agent_1",
      userId: "user_1",
    });

    expect(row).toEqual({
      agent: {
        id: "agent_1",
        name: "Operations Assistant",
        status: "active",
        summary: "Handles daily summaries",
      },
      navigation: {
        contacts: true,
        tasks: true,
        runs: true,
        integrations: true,
        apiKeys: true,
        settings: true,
      },
      capabilities: {
        canEdit: true,
        canManageApiKeys: true,
      },
    });
  });

  it("lists agent contacts", async () => {
    selectResults.push([
      {
        id: "contact_1",
        name: "Boss",
        status: "active",
        notes: "Primary stakeholder",
        metadata: { title: "CEO" },
        createdAt: new Date("2026-03-26T00:00:00.000Z"),
        updatedAt: new Date("2026-03-26T00:00:00.000Z"),
      },
    ]);

    const adapter = createAdapter();
    const page = await adapter.listAgentContacts({
      agentId: "agent_1",
      userId: "user_1",
    });

    expect(page.items[0]).toEqual(
      expect.objectContaining({
        id: "contact_1",
        name: "Boss",
      })
    );
    expect(page.pageInfo.total).toBe(1);
  });

  it("lists agent tasks", async () => {
    selectResults.push([
      {
        id: "task_1",
        goal: "Send daily summary",
        status: "active",
        lastRunAt: new Date("2026-03-26T00:00:00.000Z"),
        lastRunStatus: "completed",
        targetContactName: "Boss",
      },
    ]);

    const adapter = createAdapter();
    const page = await adapter.listAgentTasks({
      agentId: "agent_1",
      userId: "user_1",
    });

    expect(page.items[0]).toEqual(
      expect.objectContaining({
        id: "task_1",
        title: "Send daily summary",
      })
    );
    expect(page.pageInfo.total).toBe(1);
  });

  it("lists agent runs", async () => {
    selectResults.push([
      {
        id: "run_1",
        status: "completed",
        truthState: "created",
        reasonCode: "task_created",
        contactName: "Boss",
        taskTitle: "Send daily summary",
        createdAt: new Date("2026-03-26T00:00:00.000Z"),
      },
    ]);

    const adapter = createAdapter();
    const page = await adapter.listAgentRuns({
      agentId: "agent_1",
      userId: "user_1",
    });

    expect(page.items[0]).toEqual(
      expect.objectContaining({
        id: "run_1",
        truthState: "created",
      })
    );
    expect(page.pageInfo.total).toBe(1);
  });

  it("returns run details including outcome execution memory and audit", async () => {
    selectResults.push(
      [
        {
          id: "run_1",
          truthState: "created",
          resultSummary: "task_created",
          status: "completed",
          summaryCode: "task_created",
        },
      ],
      [
        {
          scope: "contact",
          summary: "Follow up tomorrow",
          contactId: "contact_1",
        },
      ],
      [
        {
          eventType: "policy_checked",
          summary: "Allowed by policy",
          createdAt: new Date("2026-03-26T00:00:00.000Z"),
        },
      ]
    );

    const adapter = createAdapter();
    const item = await adapter.getAgentRunDetails({
      agentId: "agent_1",
      runId: "run_1",
      userId: "user_1",
    });

    expect(item).toEqual({
      id: "run_1",
      outcome: {
        truthState: "created",
        reasonCode: "task_created",
        summary: "task_created",
      },
      execution: {
        status: "completed",
        summaryCode: "task_created",
      },
      memory: {
        suggestions: [
          {
            scope: "contact",
            summary: "Follow up tomorrow",
            contactId: "contact_1",
          },
        ],
      },
      audit: {
        events: [
          {
            code: "policy_checked",
            summary: "Allowed by policy",
            createdAt: new Date("2026-03-26T00:00:00.000Z"),
          },
        ],
      },
    });
  });

  it("lists agent integrations", async () => {
    selectResults.push([
      {
        id: "integration_1",
        integrationKey: "slack",
        status: "active",
        installationState: "ready",
        healthState: "ok",
      },
    ]);

    const adapter = createAdapter();
    const page = await adapter.listAgentIntegrations({
      agentId: "agent_1",
      userId: "user_1",
    });

    expect(page.items[0]).toEqual(
      expect.objectContaining({
        id: "integration_1",
        integrationKey: "slack",
      })
    );
  });

  it("lists agent api keys", async () => {
    selectResults.push([
      {
        id: "key_1",
        name: "Default Key",
        status: "active",
        keyPrefix: "aok_live_1234",
        lastUsedAt: null,
        createdAt: new Date("2026-03-26T00:00:00.000Z"),
      },
    ]);

    const adapter = createAdapter();
    const page = await adapter.listAgentApiKeys({
      agentId: "agent_1",
      userId: "user_1",
    });

    expect(page.items[0]).toEqual(
      expect.objectContaining({
        id: "key_1",
        keyPrefix: "aok_live_1234",
      })
    );
  });

  it("returns agent settings with current persona", async () => {
    selectResults.push([
      {
        agentId: "agent_1",
        name: "Operations Assistant",
        status: "active",
        summary: "Operations Assistant",
        identity: "Operations Assistant",
        responsibilities: ["Track updates"],
        rulesSummary: "Be concise.",
      },
    ]);

    const adapter = createAdapter();
    const item = await adapter.getAgentSettings({
      agentId: "agent_1",
      userId: "user_1",
    });

    expect(item).toEqual({
      agentId: "agent_1",
      name: "Operations Assistant",
      summary: "Operations Assistant",
      status: "active",
      persona: {
        identity: "Operations Assistant",
        responsibilities: ["Track updates"],
        rulesSummary: "Be concise.",
      },
    });
  });
});
