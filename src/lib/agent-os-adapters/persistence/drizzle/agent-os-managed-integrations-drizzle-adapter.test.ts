import { beforeEach, describe, expect, it, mock } from "bun:test";
import { createDrizzleAgentOsManagedIntegrationsAdapter } from "./agent-os-managed-integrations-drizzle-adapter";

const selectResults: unknown[][] = [];
const insertResults: unknown[][] = [];

function createSelectChain(result: unknown[]) {
  const chain = {
    from: mock(() => chain),
    where: mock(() => chain),
    leftJoin: mock(() => chain),
    innerJoin: mock(() => chain),
    orderBy: mock(() => chain),
    limit: mock(async () => result),
    then: (resolve: (value: unknown[]) => unknown) =>
      Promise.resolve(resolve(result)),
  };

  return chain;
}

const select = mock(() => createSelectChain(selectResults.shift() ?? []));
const insertValues = mock(async (_payload: unknown) => insertResults.shift() ?? []);
const insert = mock(() => ({
  values: insertValues,
}));
const updateWhere = mock(async () => []);
const updateSet = mock((_payload: unknown) => ({
  where: updateWhere,
}));
const update = mock(() => ({
  set: updateSet,
}));

function createAdapter() {
  return createDrizzleAgentOsManagedIntegrationsAdapter({
    select,
    insert,
    update,
  } as never);
}

describe("drizzle agent os managed integrations adapter", () => {
  beforeEach(() => {
    selectResults.length = 0;
    insertResults.length = 0;
    select.mockClear();
    insert.mockClear();
    insertValues.mockClear();
    update.mockClear();
    updateSet.mockClear();
    updateWhere.mockClear();
  });

  it("lists integrations for one agent with grouped tool snapshots", async () => {
    selectResults.push([
      {
        integration: {
          id: "integration_1",
          agentId: "agent_1",
          integrationKey: "slack",
          status: "active",
          installationState: "ready",
          healthState: "ok",
        },
        tool: {
          id: "tool_1",
          toolKey: "slack.send_message",
          toolName: "Send Message",
          status: "enabled",
        },
      },
    ]);

    const adapter = createAdapter();
    const rows = await adapter.listAgentIntegrations({ agentId: "agent_1" });

    expect(rows).toEqual([
      expect.objectContaining({
        id: "integration_1",
        integrationKey: "slack",
        tools: [
          expect.objectContaining({
            id: "tool_1",
            toolKey: "slack.send_message",
          }),
        ],
      }),
    ]);
  });

  it("normalizes missing tool binding status to undefined", async () => {
    selectResults.push([
      {
        integration: {
          id: "integration_1",
          agentId: "agent_1",
          integrationKey: "slack",
          status: "active",
          installationState: "ready",
          healthState: "ok",
        },
        tool: {
          id: "tool_1",
          toolKey: "slack.send_message",
          toolName: "Send Message",
          status: null,
        },
      },
    ]);

    const adapter = createAdapter();
    const rows = await adapter.listAgentIntegrations({ agentId: "agent_1" });

    expect(rows[0]?.tools[0]).toEqual(
      expect.objectContaining({
        id: "tool_1",
        status: undefined,
      })
    );
  });

  it("creates one agent-scoped integration installation", async () => {
    insertResults.push([{ id: "integration_1" }]);

    const adapter = createAdapter();
    const created = await adapter.installAgentIntegration({
      agentId: "agent_1",
      integrationKey: "slack",
      installedBy: "user_1",
      config: { workspace: "acme" },
    });

    expect(insert).toHaveBeenCalledTimes(1);
    expect(insertValues.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({
        agentId: "agent_1",
        integrationKey: "slack",
        providerKind: "mcp",
        installMode: "managed_wrapper",
        installedBy: "user_1",
        config: { workspace: "acme" },
      })
    );
    expect(created).toEqual({ integrationId: "integration_1" });
  });

  it("syncs integration tool catalog snapshots", async () => {
    const adapter = createAdapter();

    await adapter.syncAgentIntegrationTools({
      integrationId: "integration_1",
      tools: [
        {
          toolKey: "slack.send_message",
          toolName: "Send Message",
          toolKind: "write",
          riskLevel: "medium",
          executionMode: "remote",
          supportsImmediateExecution: true,
          rawDescriptor: { title: "Send Message" },
        },
      ],
    });

    expect(insert).toHaveBeenCalledTimes(1);
    expect(insertValues.mock.calls[0]?.[0]).toEqual([
      expect.objectContaining({
        integrationId: "integration_1",
        toolKey: "slack.send_message",
        toolName: "Send Message",
      }),
    ]);
  });

  it("updates one tool binding without using org or installation ids", async () => {
    const adapter = createAdapter();

    await adapter.updateAgentToolBinding({
      agentId: "agent_1",
      integrationId: "integration_1",
      integrationToolId: "tool_1",
      status: "enabled",
      executionPolicy: "allow",
      triggerPolicy: "agent_may_execute",
      createdBy: "user_1",
    });

    expect(insert).toHaveBeenCalledTimes(1);
    expect(insertValues.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({
        agentId: "agent_1",
        integrationId: "integration_1",
        integrationToolId: "tool_1",
        status: "enabled",
      })
    );
  });
});
