import { afterEach, describe, expect, it, mock } from "bun:test";

let currentUser: { id: string } | null = { id: "user_1" };
let nextPageModel = {
  items: [
    {
      id: "run_1",
      status: "completed",
      truthState: "understood",
      reasonCode: "completed",
      contactName: "张三",
      taskTitle: "跟进季度复盘",
      createdAt: new Date("2026-03-26T09:00:00Z"),
    },
  ],
  selected: {
    id: "run_1",
    outcome: {
      truthState: "understood",
      reasonCode: "completed",
      summary: "已完成提醒",
    },
    execution: {
      status: "completed",
      summaryCode: "tool_executed",
    },
    memory: {
      suggestions: [],
    },
    audit: {
      events: [],
    },
  },
  pageInfo: {
    total: 1,
    limit: 20,
    offset: 0,
  },
};

const getUser = mock(async () => currentUser);
const listAgentRuns = mock(async () => nextPageModel);
const createDrizzleAgentOsManagementQueryAdapter = mock(() => ({ kind: "query" }));
const createDrizzleAgentApiKeyAdapter = mock(() => ({ kind: "authz" }));
const redirect = mock((location: string) => {
  throw new Error(`redirect:${location}`);
});

const AgentRunsPanel = mock((props: Record<string, unknown>) => ({
  __mockComponent: "AgentRunsPanel",
  props,
}));

mock.module("next/navigation", () => ({ redirect }));
mock.module("@/lib/auth-server", () => ({ getUser }));
mock.module("@/lib/agent-os-management-application", () => ({
  listManageableAgents: mock(async () => []),
  getAgentWorkspaceShell: mock(async () => null),
  listAgentContacts: mock(async () => null),
  listAgentTasks: mock(async () => null),
  listAgentRuns,
  getAgentRunDetails: mock(async () => null),
  listAgentIntegrations: mock(async () => null),
  listAgentApiKeys: mock(async () => null),
  getAgentSettings: mock(async () => null),
}));
mock.module("@/lib/agent-os-adapters/persistence/drizzle", () => ({
  createDrizzleAgentOsManagementQueryAdapter,
  createDrizzleAgentApiKeyAdapter,
}));
mock.module("@/components/agent-os-console/agent-runs-panel", () => ({
  AgentRunsPanel,
}));

const pageModulePromise = import("./page");

function flattenElements(node: any): any[] {
  if (!node) return [];
  const children = Array.isArray(node.props?.children)
    ? node.props.children
    : node.props?.children
      ? [node.props.children]
      : [];
  return [node, ...children.flatMap((child: any) => flattenElements(child))];
}

describe("agent runs page", () => {
  afterEach(() => {
    currentUser = { id: "user_1" };
    getUser.mockClear();
    listAgentRuns.mockClear();
    createDrizzleAgentOsManagementQueryAdapter.mockClear();
    createDrizzleAgentApiKeyAdapter.mockClear();
    redirect.mockClear();
    AgentRunsPanel.mockClear();
  });

  it("loads agent runs and renders the runs panel", async () => {
    const { default: Page } = await pageModulePromise;
    const element = await Page({
      params: Promise.resolve({ agentId: "agent_1" }),
    });

    expect(listAgentRuns).toHaveBeenCalled();
    expect(flattenElements(element)).toContainEqual(
      expect.objectContaining({
        type: AgentRunsPanel,
        props: expect.objectContaining({
          page: nextPageModel,
        }),
      })
    );
  });
});
