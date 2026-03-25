import { afterEach, describe, expect, it, mock } from "bun:test";

let currentAuth:
  | {
      user: { id: string };
      isAdmin: boolean;
    }
  | null = {
  user: { id: "user_1" },
  isAdmin: false,
};

const requireOrgOwnerOrAdmin = mock(async () => currentAuth);
const listManagedIntegrationInstallationsForOrg = mock(async () => [
  {
    integration: {
      integrationKey: "external_messaging",
      displayName: "外部消息集成",
    },
    descriptor: {
      authMode: "oauth",
    },
    setupSchema: {
      fields: [{ key: "clientId" }],
    },
    setupStatus: {
      installationState: "needs_auth",
      healthState: "reauth_required",
      missingFields: [],
      nextAction: "open_oauth",
      actionLabel: "前往外部消息平台授权",
      actionUrl: "https://example.com/oauth/external-messaging",
    },
    installation: null,
  },
]);
const saveManagedIntegrationInstallation = mock(async () => ({
  validation: {
    valid: true,
    healthState: "ok",
    grantedScopes: ["external.message.send"],
    errors: [],
  },
}));

mock.module("@/lib/org-auth", () => ({
  requireOrgOwnerOrAdmin,
}));

mock.module("@/lib/digital-employees/integrations/service", () => ({
  listManagedIntegrationInstallationsForOrg,
  saveManagedIntegrationInstallation,
}));

const routeModulePromise = import("./route");

describe("org managed integrations collection route", () => {
  afterEach(() => {
    currentAuth = {
      user: { id: "user_1" },
      isAdmin: false,
    };
    requireOrgOwnerOrAdmin.mockClear();
    listManagedIntegrationInstallationsForOrg.mockClear();
  });

  it("returns forbidden when the viewer is not an org owner or admin", async () => {
    currentAuth = null;
    const { GET } = await routeModulePromise;

    const response = await GET(new Request("http://localhost") as never, {
      params: Promise.resolve({ id: "org_1" }),
    });

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "Forbidden",
    });
  });

  it("returns the managed integrations list for the org", async () => {
    const { GET } = await routeModulePromise;

    const response = await GET(new Request("http://localhost") as never, {
      params: Promise.resolve({ id: "org_1" }),
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      integrations: [
        expect.objectContaining({
          integration: {
            integrationKey: "external_messaging",
            displayName: "外部消息集成",
          },
          setupStatus: {
            installationState: "needs_auth",
            healthState: "reauth_required",
            missingFields: [],
            nextAction: "open_oauth",
            actionLabel: "前往外部消息平台授权",
            actionUrl: "https://example.com/oauth/external-messaging",
          },
        }),
      ],
    });
    expect(listManagedIntegrationInstallationsForOrg).toHaveBeenCalledWith("org_1");
  });
});
