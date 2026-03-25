import { afterEach, describe, expect, it, mock } from "bun:test";

let currentUser: { id: string } | null = { id: "user_1" };
let nextShell = {
  agent: {
    id: "agent_1",
    name: "运营助理",
    summary: "负责联系人运营",
    status: "active",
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
};

const getUser = mock(async () => currentUser);
const getAgentWorkspaceShell = mock(async () => nextShell);
const createDrizzleAgentOsManagementQueryAdapter = mock(() => ({ kind: "query" }));
const createDrizzleAgentApiKeyAdapter = mock(() => ({ kind: "authz" }));
const redirect = mock((location: string) => {
  throw new Error(`redirect:${location}`);
});

const AgentWorkspaceShell = mock((props: Record<string, unknown>) => ({
  __mockComponent: "AgentWorkspaceShell",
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
  getAgentWorkspaceShell,
  listAgentContacts: mock(async () => null),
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

mock.module("@/components/agent-os-console/agent-workspace-shell", () => ({
  AgentWorkspaceShell,
}));

const layoutModulePromise = import("./layout");

function flattenElements(node: any): any[] {
  if (!node) return [];
  const children = Array.isArray(node.props?.children)
    ? node.props.children
    : node.props?.children
      ? [node.props.children]
      : [];
  return [node, ...children.flatMap((child: any) => flattenElements(child))];
}

describe("agent workspace layout", () => {
  afterEach(() => {
    currentUser = { id: "user_1" };
    nextShell = {
      agent: {
        id: "agent_1",
        name: "运营助理",
        summary: "负责联系人运营",
        status: "active",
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
    };
    getUser.mockClear();
    getAgentWorkspaceShell.mockClear();
    createDrizzleAgentOsManagementQueryAdapter.mockClear();
    createDrizzleAgentApiKeyAdapter.mockClear();
    redirect.mockClear();
    AgentWorkspaceShell.mockClear();
  });

  it("loads the workspace shell and wraps the agent workspace", async () => {
    const { default: Layout } = await layoutModulePromise;

    const element = await Layout({
      params: Promise.resolve({ agentId: "agent_1" }),
      children: { type: "div", props: { children: "child" } },
    });

    expect(getAgentWorkspaceShell).toHaveBeenCalledWith(
      { agentId: "agent_1" },
      { userId: "user_1" },
      {
        query: { kind: "query" },
        authorization: { kind: "authz" },
      }
    );
    expect(flattenElements(element)).toContainEqual(
      expect.objectContaining({
        type: AgentWorkspaceShell,
        props: expect.objectContaining({
          shell: nextShell,
        }),
      })
    );
  });

  it("redirects back to the agent list when the shell is missing", async () => {
    nextShell = null as never;
    const { default: Layout } = await layoutModulePromise;

    await expect(
      Layout({
        params: Promise.resolve({ agentId: "agent_1" }),
        children: null,
      })
    ).rejects.toThrow("redirect:/console/agent-os");
  });
});
