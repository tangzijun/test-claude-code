import { afterEach, describe, expect, it, mock } from "bun:test";

let currentUser: { id: string } | null = { id: "user_1" };
let nextPageModel = {
  items: [
    {
      id: "contact_1",
      name: "张三",
      summary: "关键客户",
      lastMessagePreview: "请更新方案",
      lastInteractedAt: new Date("2026-03-26T09:00:00Z"),
    },
  ],
  selected: {
    id: "contact_1",
    name: "张三",
    summary: "关键客户",
    status: "active",
    notes: "重点跟进",
  },
  pageInfo: {
    total: 1,
    limit: 20,
    offset: 0,
  },
};

const getUser = mock(async () => currentUser);
const listAgentContacts = mock(async () => nextPageModel);
const createDrizzleAgentOsManagementQueryAdapter = mock(() => ({ kind: "query" }));
const createDrizzleAgentApiKeyAdapter = mock(() => ({ kind: "authz" }));
const redirect = mock((location: string) => {
  throw new Error(`redirect:${location}`);
});

const AgentContactsPanel = mock((props: Record<string, unknown>) => ({
  __mockComponent: "AgentContactsPanel",
  props,
}));

mock.module("next/navigation", () => ({
  redirect,
}));

mock.module("@/lib/auth-server", () => ({
  getUser,
}));

mock.module("@/lib/agent-os-management-application", () => ({
  listManageableAgents: mock(async () => []),
  getAgentWorkspaceShell: mock(async () => null),
  listAgentContacts,
  listAgentTasks: mock(async () => null),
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

mock.module("@/components/agent-os-console/agent-contacts-panel", () => ({
  AgentContactsPanel,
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

describe("agent contacts page", () => {
  afterEach(() => {
    currentUser = { id: "user_1" };
    getUser.mockClear();
    listAgentContacts.mockClear();
    createDrizzleAgentOsManagementQueryAdapter.mockClear();
    createDrizzleAgentApiKeyAdapter.mockClear();
    redirect.mockClear();
    AgentContactsPanel.mockClear();
  });

  it("loads agent contacts and renders the contacts panel", async () => {
    const { default: Page } = await pageModulePromise;

    const element = await Page({
      params: Promise.resolve({ agentId: "agent_1" }),
    });

    expect(listAgentContacts).toHaveBeenCalledWith(
      { agentId: "agent_1" },
      { userId: "user_1" },
      {
        query: { kind: "query" },
        authorization: { kind: "authz" },
      }
    );
    expect(flattenElements(element)).toContainEqual(
      expect.objectContaining({
        type: AgentContactsPanel,
        props: expect.objectContaining({
          page: nextPageModel,
        }),
      })
    );
  });
});
