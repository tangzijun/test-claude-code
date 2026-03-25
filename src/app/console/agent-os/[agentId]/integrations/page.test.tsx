import { afterEach, describe, expect, it, mock } from "bun:test";

let currentUser: { id: string } | null = { id: "user_1" };
let nextPageModel = {
  items: [
    {
      id: "integration_1",
      integrationKey: "notion",
      status: "active",
      installationState: "connected",
      healthState: "healthy",
    },
  ],
  selected: {
    id: "integration_1",
    integrationKey: "notion",
    status: "active",
    installationState: "connected",
    healthState: "healthy",
    tools: [],
  },
  pageInfo: {
    total: 1,
    limit: 20,
    offset: 0,
  },
};

const getUser = mock(async () => currentUser);
const listAgentIntegrations = mock(async () => nextPageModel);
const createDrizzleAgentOsManagementQueryAdapter = mock(() => ({ kind: "query" }));
const createDrizzleAgentApiKeyAdapter = mock(() => ({ kind: "authz" }));
const redirect = mock((location: string) => {
  throw new Error(`redirect:${location}`);
});

const AgentIntegrationsPanel = mock((props: Record<string, unknown>) => ({
  __mockComponent: "AgentIntegrationsPanel",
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
  listAgentIntegrations,
  listAgentApiKeys: mock(async () => null),
  getAgentSettings: mock(async () => null),
}));
mock.module("@/lib/agent-os-adapters/persistence/drizzle", () => ({
  createDrizzleAgentOsManagementQueryAdapter,
  createDrizzleAgentApiKeyAdapter,
}));
mock.module("@/components/agent-os-console/agent-integrations-panel", () => ({
  AgentIntegrationsPanel,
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

describe("agent integrations page", () => {
  afterEach(() => {
    currentUser = { id: "user_1" };
    getUser.mockClear();
    listAgentIntegrations.mockClear();
    createDrizzleAgentOsManagementQueryAdapter.mockClear();
    createDrizzleAgentApiKeyAdapter.mockClear();
    redirect.mockClear();
    AgentIntegrationsPanel.mockClear();
  });

  it("loads integrations and renders the integrations panel", async () => {
    const { default: Page } = await pageModulePromise;
    const element = await Page({
      params: Promise.resolve({ agentId: "agent_1" }),
    });

    expect(listAgentIntegrations).toHaveBeenCalled();
    expect(flattenElements(element)).toContainEqual(
      expect.objectContaining({
        type: AgentIntegrationsPanel,
        props: expect.objectContaining({
          page: nextPageModel,
        }),
      })
    );
  });
});
