import { afterEach, describe, expect, it, mock } from "bun:test";

let currentUser: { id: string } | null = { id: "user_1" };
let nextAgents = [
  {
    id: "agent_1",
    name: "运营助理",
    summary: "负责联系人运营",
    status: "active",
    contactCount: 24,
    taskCount: 3,
    lastActivityAt: new Date("2026-03-26T09:00:00Z"),
  },
];

const getUser = mock(async () => currentUser);
const listManageableAgents = mock(async () => nextAgents);
const createDrizzleAgentOsManagementQueryAdapter = mock(() => ({ kind: "query" }));
const createDrizzleAgentApiKeyAdapter = mock(() => ({ kind: "authz" }));
const redirect = mock((location: string) => {
  throw new Error(`redirect:${location}`);
});

const AgentSummaryCardGrid = mock((props: Record<string, unknown>) => ({
  __mockComponent: "AgentSummaryCardGrid",
  props,
}));

mock.module("next/navigation", () => ({
  redirect,
}));

mock.module("@/lib/auth-server", () => ({
  getUser,
}));

mock.module("@/lib/agent-os-management-application", () => ({
  listManageableAgents,
  getAgentWorkspaceShell: mock(async () => null),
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

mock.module("@/components/agent-os-console/agent-summary-card-grid", () => ({
  AgentSummaryCardGrid,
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

describe("agent os page", () => {
  afterEach(() => {
    currentUser = { id: "user_1" };
    nextAgents = [
      {
        id: "agent_1",
        name: "运营助理",
        summary: "负责联系人运营",
        status: "active",
        contactCount: 24,
        taskCount: 3,
        lastActivityAt: new Date("2026-03-26T09:00:00Z"),
      },
    ];
    getUser.mockClear();
    listManageableAgents.mockClear();
    createDrizzleAgentOsManagementQueryAdapter.mockClear();
    createDrizzleAgentApiKeyAdapter.mockClear();
    redirect.mockClear();
    AgentSummaryCardGrid.mockClear();
  });

  it("loads the manageable agents and passes them to the card grid", async () => {
    const { default: Page } = await pageModulePromise;

    const element = await Page();

    expect(listManageableAgents).toHaveBeenCalledWith(
      { userId: "user_1" },
      {
        query: { kind: "query" },
      }
    );
    expect(flattenElements(element)).toContainEqual(
      expect.objectContaining({
        type: AgentSummaryCardGrid,
        props: expect.objectContaining({
          items: nextAgents,
        }),
      })
    );
  });

  it("redirects to login without a session", async () => {
    currentUser = null;
    const { default: Page } = await pageModulePromise;

    await expect(Page()).rejects.toThrow("redirect:/auth/login");
  });
});
