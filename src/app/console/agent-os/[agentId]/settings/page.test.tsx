import { afterEach, describe, expect, it, mock } from "bun:test";

let currentUser: { id: string } | null = { id: "user_1" };
let nextSettings = {
  agentId: "agent_1",
  name: "运营助理",
  summary: "负责联系人运营",
  status: "active",
  persona: {
    identity: "运营协调员",
    responsibilities: ["联系人跟进", "任务协调"],
    rulesSummary: "不得主动发送敏感信息",
  },
};

const getUser = mock(async () => currentUser);
const getAgentSettings = mock(async () => nextSettings);
const createDrizzleAgentOsManagementQueryAdapter = mock(() => ({ kind: "query" }));
const createDrizzleAgentApiKeyAdapter = mock(() => ({ kind: "authz" }));
const redirect = mock((location: string) => {
  throw new Error(`redirect:${location}`);
});

const AgentSettingsPanel = mock((props: Record<string, unknown>) => ({
  __mockComponent: "AgentSettingsPanel",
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
  listAgentApiKeys: mock(async () => null),
  getAgentSettings,
}));
mock.module("@/lib/agent-os-adapters/persistence/drizzle", () => ({
  createDrizzleAgentOsManagementQueryAdapter,
  createDrizzleAgentApiKeyAdapter,
}));
mock.module("@/components/agent-os-console/agent-settings-panel", () => ({
  AgentSettingsPanel,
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

describe("agent settings page", () => {
  afterEach(() => {
    currentUser = { id: "user_1" };
    getUser.mockClear();
    getAgentSettings.mockClear();
    createDrizzleAgentOsManagementQueryAdapter.mockClear();
    createDrizzleAgentApiKeyAdapter.mockClear();
    redirect.mockClear();
    AgentSettingsPanel.mockClear();
  });

  it("loads settings and renders the settings panel", async () => {
    const { default: Page } = await pageModulePromise;
    const element = await Page({
      params: Promise.resolve({ agentId: "agent_1" }),
    });

    expect(getAgentSettings).toHaveBeenCalled();
    expect(flattenElements(element)).toContainEqual(
      expect.objectContaining({
        type: AgentSettingsPanel,
        props: expect.objectContaining({
          settings: nextSettings,
        }),
      })
    );
  });

  it("redirects back to the agent list when settings are missing", async () => {
    nextSettings = null as never;
    const { default: Page } = await pageModulePromise;

    await expect(
      Page({
        params: Promise.resolve({ agentId: "agent_1" }),
      })
    ).rejects.toThrow("redirect:/console/agent-os");
  });
});
