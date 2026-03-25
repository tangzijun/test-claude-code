import { afterEach, describe, expect, it, mock } from "bun:test";

let currentUser: { id: string } | null = { id: "user_1" };
let nextPageModel = {
  items: [
    {
      id: "key_1",
      name: "主运行 Key",
      status: "active",
      keyPrefix: "sk-agent",
      lastUsedAt: new Date("2026-03-26T09:00:00Z"),
      createdAt: new Date("2026-03-25T09:00:00Z"),
    },
  ],
  pageInfo: {
    total: 1,
    limit: 20,
    offset: 0,
  },
};

const getUser = mock(async () => currentUser);
const listAgentApiKeys = mock(async () => nextPageModel);
const createDrizzleAgentOsManagementQueryAdapter = mock(() => ({ kind: "query" }));
const createDrizzleAgentApiKeyAdapter = mock(() => ({ kind: "authz" }));
const redirect = mock((location: string) => {
  throw new Error(`redirect:${location}`);
});

const AgentApiKeysPanel = mock((props: Record<string, unknown>) => ({
  __mockComponent: "AgentApiKeysPanel",
  props,
}));

mock.module("next/navigation", () => ({ redirect }));
mock.module("@/lib/auth-server", () => ({ getUser }));
mock.module("@/lib/agent-os-management-application", () => ({
  listManageableAgents: mock(async () => []),
  getAgentWorkspaceShell: mock(async () => null),
  listAgentContacts: mock(async () => null),
  listAgentTasks: mock(async () => null),
  listAgentRuns: mock(async () => null),
  getAgentRunDetails: mock(async () => null),
  listAgentIntegrations: mock(async () => null),
  listAgentApiKeys,
  getAgentSettings: mock(async () => null),
}));
mock.module("@/lib/agent-os-adapters/persistence/drizzle", () => ({
  createDrizzleAgentOsManagementQueryAdapter,
  createDrizzleAgentApiKeyAdapter,
}));
mock.module("@/components/agent-os-console/agent-api-keys-panel", () => ({
  AgentApiKeysPanel,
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

describe("agent api keys page", () => {
  afterEach(() => {
    currentUser = { id: "user_1" };
    getUser.mockClear();
    listAgentApiKeys.mockClear();
    createDrizzleAgentOsManagementQueryAdapter.mockClear();
    createDrizzleAgentApiKeyAdapter.mockClear();
    redirect.mockClear();
    AgentApiKeysPanel.mockClear();
  });

  it("loads api keys and renders the api keys panel", async () => {
    const { default: Page } = await pageModulePromise;
    const element = await Page({
      params: Promise.resolve({ agentId: "agent_1" }),
    });

    expect(listAgentApiKeys).toHaveBeenCalled();
    expect(flattenElements(element)).toContainEqual(
      expect.objectContaining({
        type: AgentApiKeysPanel,
        props: expect.objectContaining({
          page: nextPageModel,
        }),
      })
    );
  });
});
