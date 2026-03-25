import { afterEach, beforeEach, describe, expect, it, mock } from "bun:test";

let currentAdmin: { id: string } | null = { id: "admin_1" };

const getSuperAdminUser = mock(async () => currentAdmin);
const redirect = mock((location: string) => {
  throw new Error(`redirect:${location}`);
});
const ManagedIntegrationCatalogManager = mock(() => ({
  __mockComponent: "ManagedIntegrationCatalogManager",
}));

mock.module("next/navigation", () => ({
  redirect,
}));

mock.module("@/lib/admin-auth", () => ({
  getSuperAdminUser,
}));

mock.module("@/components/managed-integrations/catalog-manager", () => ({
  ManagedIntegrationCatalogManager,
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

describe("managed integrations catalog page", () => {
  beforeEach(() => {
    currentAdmin = { id: "admin_1" };
    getSuperAdminUser.mockClear();
    redirect.mockClear();
    ManagedIntegrationCatalogManager.mockClear();
  });

  afterEach(() => {
    getSuperAdminUser.mockClear();
    redirect.mockClear();
    ManagedIntegrationCatalogManager.mockClear();
  });

  it("redirects non super admins to console", async () => {
    currentAdmin = null;
    const { default: Page } = await pageModulePromise;

    await expect(Page()).rejects.toThrow("redirect:/console");
  });

  it("renders the catalog manager for super admins", async () => {
    const { default: Page } = await pageModulePromise;

    const element = await Page();
    expect(flattenElements(element)).toContainEqual(
      expect.objectContaining({
        type: ManagedIntegrationCatalogManager,
      })
    );
  });
});
