import { afterEach, describe, expect, it, mock } from "bun:test";

let currentUser: { id: string } | null = { id: "user_1" };
let nextPageModel = {
  items: [
    {
      id: "task_1",
      title: "跟进季度复盘",
      status: "active",
      targetContactName: "张三",
      lastRunAt: new Date("2026-03-26T09:00:00Z"),
      lastRunSummary: "已发送提醒",
    },
  ],
  selected: {
    id: "task_1",
    title: "跟进季度复盘",
    status: "active",
    targetContactName: "张三",
    description: "每周跟进一次",
  },
  pageInfo: {
    total: 1,
    limit: 20,
    offset: 0,
  },
};

const getUser = mock(async () => currentUser);
const listAgentTasks = mock(async () => nextPageModel);
const createDrizzleAgentOsManagementQueryAdapter = mock(() => ({ kind: "query" }));
const createDrizzleAgentApiKeyAdapter = mock(() => ({ kind: "authz" }));
const redirect = mock((location: string) => {
  throw new Error(`redirect:${location}`);
});

const AgentTasksPanel = mock((props: Record<string, unknown>) => ({
  __mockComponent: "AgentTasksPanel",
  props,
}));

mock.module("next/navigation", () => ({
  redirect,
}));
mock.module("@/lib/auth-server", () => ({ getUser }));
mock.module("@/lib/agent-os-management-application", () => ({
  listManageableAgents: mock(async () => []),
  getAgentWorkspaceShell: mock(async () => null),
  listAgentContacts: mock(async () => null),
  listAgentTasks,
  listAgentRuns: mock(async () => null),
  getAgentRunDetails: mock(async () => null),
  listAgentIntegrations: mock(async () => null),
  listAgentApiKeys: mock(async () => null),
  getAgentSettings: mock(async () => null),
}));
mock.module("@/lib/agent-os-adapters/persistence/drizzle", () => ({
  createDrizzleAgentOsManagementQueryAdapter,
  createDrizzleAgentApiKeyAdapter,
}));
mock.module("@/components/agent-os-console/agent-tasks-panel", () => ({
  AgentTasksPanel,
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

describe("agent tasks page", () => {
  afterEach(() => {
    currentUser = { id: "user_1" };
    getUser.mockClear();
    listAgentTasks.mockClear();
    createDrizzleAgentOsManagementQueryAdapter.mockClear();
    createDrizzleAgentApiKeyAdapter.mockClear();
    redirect.mockClear();
    AgentTasksPanel.mockClear();
  });

  it("loads agent tasks and renders the tasks panel", async () => {
    const { default: Page } = await pageModulePromise;
    const element = await Page({
      params: Promise.resolve({ agentId: "agent_1" }),
    });

    expect(listAgentTasks).toHaveBeenCalled();
    expect(flattenElements(element)).toContainEqual(
      expect.objectContaining({
        type: AgentTasksPanel,
        props: expect.objectContaining({
          page: nextPageModel,
        }),
      })
    );
  });
});
