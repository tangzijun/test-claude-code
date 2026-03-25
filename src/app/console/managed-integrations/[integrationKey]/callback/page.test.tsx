import { afterEach, beforeEach, describe, expect, it, mock } from "bun:test";
import { encodeManagedIntegrationCallbackState } from "@/lib/digital-employees/integrations/callback-state";

const redirect = mock((location: string) => {
  throw new Error(`redirect:${location}`);
});

mock.module("next/navigation", () => ({
  redirect,
}));

const pageModulePromise = import("./page");

describe("managed integration callback page", () => {
  beforeEach(() => {
    redirect.mockClear();
  });

  afterEach(() => {
    redirect.mockClear();
  });

  it("redirects to digital employees when orgId is missing", async () => {
    const { default: Page } = await pageModulePromise;

    await expect(
      Page({
        params: Promise.resolve({ integrationKey: "external_messaging" }),
        searchParams: Promise.resolve({ code: "oauth-code-123" }),
      })
    ).rejects.toThrow("redirect:/console/digital-employees");
  });

  it("forwards callback params into the authorize page", async () => {
    const { default: Page } = await pageModulePromise;

    await expect(
      Page({
        params: Promise.resolve({ integrationKey: "external_messaging" }),
        searchParams: Promise.resolve({
          orgId: "org_1",
          returnTo: "/console/digital-employees/employee_1",
          code: "oauth-code-123",
        }),
      })
    ).rejects.toThrow(
      "redirect:/console/managed-integrations/external_messaging/authorize?orgId=org_1&returnTo=%2Fconsole%2Fdigital-employees%2Femployee_1&code=oauth-code-123"
    );
  });

  it("accepts callback state and restores org context from it", async () => {
    const { default: Page } = await pageModulePromise;

    await expect(
      Page({
        params: Promise.resolve({ integrationKey: "external_messaging" }),
        searchParams: Promise.resolve({
          state: encodeManagedIntegrationCallbackState({
            integrationKey: "external_messaging",
            orgId: "org_1",
            returnTo: "/console/digital-employees/employee_1",
          }),
          code: "oauth-code-123",
        }),
      })
    ).rejects.toThrow(
      "redirect:/console/managed-integrations/external_messaging/authorize?orgId=org_1&returnTo=%2Fconsole%2Fdigital-employees%2Femployee_1&code=oauth-code-123"
    );
  });

  it("rejects callback state that belongs to another integration", async () => {
    const { default: Page } = await pageModulePromise;

    await expect(
      Page({
        params: Promise.resolve({ integrationKey: "external_messaging" }),
        searchParams: Promise.resolve({
          state: encodeManagedIntegrationCallbackState({
            integrationKey: "other_integration",
            orgId: "org_1",
            returnTo: "/console/digital-employees/employee_1",
          }),
        }),
      })
    ).rejects.toThrow("redirect:/console/digital-employees");
  });

  it("prefers provider error descriptions when the callback returns an error", async () => {
    const { default: Page } = await pageModulePromise;

    await expect(
      Page({
        params: Promise.resolve({ integrationKey: "external_messaging" }),
        searchParams: Promise.resolve({
          orgId: "org_1",
          error: "access_denied",
          error_description: "管理员取消了授权",
        }),
      })
    ).rejects.toThrow(
      "redirect:/console/managed-integrations/external_messaging/authorize?orgId=org_1&error=%E7%AE%A1%E7%90%86%E5%91%98%E5%8F%96%E6%B6%88%E4%BA%86%E6%8E%88%E6%9D%83"
    );
  });
});
