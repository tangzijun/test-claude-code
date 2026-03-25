import { beforeEach, describe, expect, it, mock } from "bun:test";
import type { RuntimeContextPort } from "@/lib/agent-os-application/ports/runtime-context-port";
import { createDrizzleRuntimeContextAdapter } from "@/lib/agent-os-adapters/persistence/drizzle/runtime-context-drizzle-adapter";

const selectResults: unknown[][] = [];

function createSelectChain(result: unknown[]) {
  const chain = {
    from: mock(() => chain),
    where: mock(() => chain),
    innerJoin: mock(() => chain),
    orderBy: mock(() => chain),
    limit: mock(async () => result),
    then: (resolve: (value: unknown[]) => unknown) => Promise.resolve(resolve(result)),
  };

  return chain;
}

const select = mock(() => createSelectChain(selectResults.shift() ?? []));

function createAdapter(): RuntimeContextPort {
  return createDrizzleRuntimeContextAdapter({
    select,
  } as never);
}

describe("drizzle runtime context adapter", () => {
  beforeEach(() => {
    selectResults.length = 0;
    select.mockClear();
  });

  it("loads agent snapshots from agent records", async () => {
    selectResults.push([
      {
        id: "agent_1",
        status: "active",
        name: "Ops Agent",
      },
    ]);

    const adapter = createAdapter();

    await expect(
      adapter.loadAgent({ agentId: "agent_1" })
    ).resolves.toEqual({
      id: "agent_1",
      status: "active",
      name: "Ops Agent",
      defaultToolCapabilityIds: [],
      metadata: undefined,
    });
  });

  it("loads the current persona snapshot", async () => {
    selectResults.push([
      {
        identity: "运营助理",
        responsibilities: ["发送日报", "跟踪异常"],
        focusAreas: ["日报", "异常跟进"],
        adminRules: { summary: "不要泄露联系人信息" },
        memoryPreferences: { retain: ["日报偏好"], avoid: ["临时闲聊"] },
      },
    ]);

    const adapter = createAdapter();

    await expect(
      adapter.loadPersona({ agentId: "agent_1" })
    ).resolves.toEqual({
      identity: "运营助理",
      responsibilities: ["发送日报", "跟踪异常"],
      focusAreas: ["日报", "异常跟进"],
      rulesSummary: "不要泄露联系人信息",
      memoryPreferences: { retain: ["日报偏好"], avoid: ["临时闲聊"] },
    });
  });

  it("loads the current contact snapshot and maps permissions from metadata", async () => {
    selectResults.push([
      {
        id: "contact_1",
        name: "Alice",
        status: "active",
        notes: "老板",
        metadata: {
          permissions: ["chat_use_self", "target_other_contacts"],
          email: "alice@example.com",
        },
      },
    ]);

    const adapter = createAdapter();

    await expect(
      adapter.loadCurrentContact({
        agentId: "agent_1",
        contactId: "contact_1",
      })
    ).resolves.toEqual({
      id: "contact_1",
      name: "Alice",
      status: "active",
      permissions: ["chat_use_self", "target_other_contacts"],
      notes: "老板",
      metadata: {
        permissions: ["chat_use_self", "target_other_contacts"],
        email: "alice@example.com",
      },
    });
  });

  it("loads agent and contact memories with scope split", async () => {
    selectResults.push([
      {
        id: "memory_1",
        scope: "agent",
        contactId: null,
        summary: "Agent-level summary",
        sourceType: "run_result",
        createdAt: new Date("2026-03-25T00:00:00.000Z"),
      },
      {
        id: "memory_2",
        scope: "contact",
        contactId: "contact_1",
        summary: "Contact-level summary",
        sourceType: "run_result",
        createdAt: new Date("2026-03-25T01:00:00.000Z"),
      },
    ]);

    const adapter = createAdapter();

    await expect(
      adapter.loadMemories({
        agentId: "agent_1",
        currentContactId: "contact_1",
      })
    ).resolves.toEqual({
      agentMemories: [
        {
          id: "memory_1",
          scope: "agent",
          contactId: null,
          summary: "Agent-level summary",
          sourceType: "run_result",
          createdAt: "2026-03-25T00:00:00.000Z",
        },
      ],
      contactMemories: [
        {
          id: "memory_2",
          scope: "contact",
          contactId: "contact_1",
          summary: "Contact-level summary",
          sourceType: "run_result",
          createdAt: "2026-03-25T01:00:00.000Z",
        },
      ],
    });
  });

  it("loads enabled tool capabilities from tool bindings", async () => {
    selectResults.push([
      {
        id: "binding_1",
        integrationId: "integration_1",
        integrationToolId: "tool_1",
        toolKey: "email.send",
        executionPolicy: "manual",
        triggerPolicy: "task_only",
      },
      {
        id: "binding_2",
        integrationId: "integration_2",
        integrationToolId: "tool_2",
        toolKey: "crm.lookup",
        executionPolicy: "auto",
        triggerPolicy: "message",
      },
    ]);

    const adapter = createAdapter();

    await expect(
      adapter.loadToolCapabilities({ agentId: "agent_1" })
    ).resolves.toEqual([
      {
        id: "binding_1",
        code: "email.send",
        kind: "deliver",
        purpose: "email.send",
        requiredTargetFields: ["email"],
        constraints: {
          integrationId: "integration_1",
          integrationToolId: "tool_1",
          executionPolicy: "manual",
          triggerPolicy: "task_only",
        },
      },
      {
        id: "binding_2",
        code: "crm.lookup",
        kind: "read",
        purpose: "crm.lookup",
        requiredTargetFields: undefined,
        constraints: {
          integrationId: "integration_2",
          integrationToolId: "tool_2",
          executionPolicy: "auto",
          triggerPolicy: "message",
        },
      },
    ]);
  });
});
