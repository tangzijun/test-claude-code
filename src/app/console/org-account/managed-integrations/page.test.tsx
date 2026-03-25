import { afterEach, beforeEach, describe, expect, it, mock } from "bun:test";

let currentUser: { id: string } | null = { id: "user_1" };
let nextBinding: { orgId: string; role: "owner" | "admin" | "member" } | undefined = {
  orgId: "org_1",
  role: "owner",
};

const getUser = mock(async () => currentUser);
const redirect = mock((location: string) => {
  throw new Error(`redirect:${location}`);
});
const dbSelect = mock(() => ({
  from: mock(() => ({
    where: mock(async () => (nextBinding ? [nextBinding] : [])),
  })),
}));

const ManagedIntegrationPanel = mock((props: Record<string, unknown>) => ({
  __mockComponent: "ManagedIntegrationPanel",
  props,
}));

mock.module("next/navigation", () => ({
  redirect,
}));

mock.module("@/lib/auth-server", () => ({
  getUser,
}));

mock.module("@/lib/db", () => ({
  db: {
    select: dbSelect,
  },
}));

mock.module("@/components/digital-employees/managed-integration-panel", () => ({
  ManagedIntegrationPanel,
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

describe("org managed integrations page", () => {
  beforeEach(() => {
    currentUser = { id: "user_1" };
    nextBinding = { orgId: "org_1", role: "owner" };
    getUser.mockClear();
    redirect.mockClear();
    dbSelect.mockClear();
    ManagedIntegrationPanel.mockClear();
  });

  afterEach(() => {
    getUser.mockClear();
    redirect.mockClear();
    dbSelect.mockClear();
    ManagedIntegrationPanel.mockClear();
  });

  it("redirects to login when the viewer is not authenticated", async () => {
    currentUser = null;
    const { default: Page } = await pageModulePromise;

    await expect(Page()).rejects.toThrow("redirect:/auth/login");
  });

  it("redirects to console when the viewer is not an org manager", async () => {
    nextBinding = { orgId: "org_1", role: "member" };
    const { default: Page } = await pageModulePromise;

    await expect(Page()).rejects.toThrow("redirect:/console");
  });

  it("renders the managed integration panel in org-only mode", async () => {
    const { default: Page } = await pageModulePromise;

    const element = await Page();
    expect(flattenElements(element)).toContainEqual(
      expect.objectContaining({
        type: ManagedIntegrationPanel,
        props: expect.objectContaining({
          orgId: "org_1",
          returnTo: "/console/org-account/managed-integrations",
        }),
      })
    );
  });
});
