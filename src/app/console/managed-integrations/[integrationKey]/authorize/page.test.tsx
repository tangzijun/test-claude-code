import { afterEach, beforeEach, describe, expect, it, mock } from "bun:test";

let currentAuth:
  | {
      user: { id: string };
      isAdmin: boolean;
    }
  | null = {
  user: { id: "user_1" },
  isAdmin: false,
};

const redirect = mock((location: string) => {
  throw new Error(`redirect:${location}`);
});

const ManagedIntegrationAuthorizeClient = mock((props: Record<string, unknown>) => ({
  __mockComponent: "ManagedIntegrationAuthorizeClient",
  props,
}));

const getManagedIntegrationInstallationForOrg = mock(async () => ({
  integration: {
    integrationKey: "external_messaging",
    displayName: "外部消息集成",
    description: "通过托管工具服务接入外部消息发送和日报拉取能力。",
    integrationMode: "managed",
    providerKind: "mcp",
    installExperience: "guided",
    status: "active",
    categories: ["messaging", "reports"],
    toolsSummary: ["发送外部消息", "拉取外部日报"],
    isOfficial: false,
  },
  descriptor: {
    integrationKey: "external_messaging",
    displayName: "外部消息集成",
    authMode: "oauth",
  },
  tools: [
    {
      toolKey: "external.message.send",
      integrationKey: "external_messaging",
    },
  ],
  setupSchema: {
    fields: [
      { key: "clientId", label: "Client ID", type: "text", required: true },
      { key: "clientSecret", label: "Client Secret", type: "secret", required: true },
    ],
  },
  setupStatus: {
    installationState: "needs_auth",
    healthState: "reauth_required",
    missingFields: [],
    nextAction: "open_oauth",
    actionLabel: "前往外部消息平台授权",
    actionUrl: "/console/managed-integrations/external_messaging/authorize",
  },
  installation: {
    id: "install_1",
    orgId: "org_1",
    integrationKey: "external_messaging",
    status: "active",
    authMode: "oauth",
    config: {
      clientId: "client_1",
      clientSecret: "secret_1",
    },
    capabilityScope: [],
    healthState: "reauth_required",
    lastError: null,
  },
}));
const requireOrgOwnerOrAdmin = mock(async () => currentAuth);

mock.module("next/navigation", () => ({
  redirect,
}));

mock.module("@/components/digital-employees/managed-integration-authorize-client", () => ({
  ManagedIntegrationAuthorizeClient,
}));

mock.module("@/lib/digital-employees/integrations/service", () => ({
  getManagedIntegrationInstallationForOrg,
}));

mock.module("@/lib/org-auth", () => ({
  requireOrgOwnerOrAdmin,
}));

const pageModulePromise = import("./page");

describe("managed integration authorize page", () => {
  beforeEach(() => {
    currentAuth = {
      user: { id: "user_1" },
      isAdmin: false,
    };
    ManagedIntegrationAuthorizeClient.mockClear();
    redirect.mockClear();
    getManagedIntegrationInstallationForOrg.mockClear();
    requireOrgOwnerOrAdmin.mockClear();
  });

  afterEach(() => {
    ManagedIntegrationAuthorizeClient.mockClear();
    redirect.mockClear();
    getManagedIntegrationInstallationForOrg.mockClear();
    requireOrgOwnerOrAdmin.mockClear();
  });

  it("redirects to digital employees when orgId is missing", async () => {
    const { default: Page } = await pageModulePromise;

    await expect(
      Page({
        params: Promise.resolve({ integrationKey: "external_messaging" }),
        searchParams: Promise.resolve({}),
      })
    ).rejects.toThrow("redirect:/console/digital-employees");
  });

  it("passes integration details into the authorize client", async () => {
    const { default: Page } = await pageModulePromise;

    const element = await Page({
      params: Promise.resolve({ integrationKey: "external_messaging" }),
      searchParams: Promise.resolve({
        orgId: "org_1",
        returnTo: "/console/digital-employees/employee_1",
        code: "oauth-code-123",
        error: "access_denied",
      }),
    });

    expect(getManagedIntegrationInstallationForOrg).toHaveBeenCalledWith({
      orgId: "org_1",
      integrationKey: "external_messaging",
    });
    expect(requireOrgOwnerOrAdmin).toHaveBeenCalledWith("org_1");
    expect(element).toMatchObject({
      type: ManagedIntegrationAuthorizeClient,
      props: expect.objectContaining({
        orgId: "org_1",
        integrationKey: "external_messaging",
        returnTo: "/console/digital-employees/employee_1",
        authorizationCode: "oauth-code-123",
        authorizationError: "access_denied",
        capabilityScope: [],
        lastError: null,
        setupStatus: expect.objectContaining({
          installationState: "needs_auth",
        }),
        tools: expect.arrayContaining([
          expect.objectContaining({ toolKey: "external.message.send" }),
        ]),
      }),
    });
  });

  it("redirects when the viewer is not an org owner or admin", async () => {
    currentAuth = null;
    const { default: Page } = await pageModulePromise;

    await expect(
      Page({
        params: Promise.resolve({ integrationKey: "external_messaging" }),
        searchParams: Promise.resolve({
          orgId: "org_1",
        }),
      })
    ).rejects.toThrow("redirect:/console/digital-employees");
  });

  it("redirects back when the integration no longer needs authorization", async () => {
    getManagedIntegrationInstallationForOrg.mockResolvedValueOnce({
      integration: {
        integrationKey: "external_messaging",
        displayName: "外部消息集成",
      },
      tools: [],
      setupStatus: {
        installationState: "ready",
        healthState: "ok",
        missingFields: [],
        nextAction: "none",
      },
      installation: {
        capabilityScope: ["external.message.send"],
        lastError: null,
      },
    });

    const { default: Page } = await pageModulePromise;

    await expect(
      Page({
        params: Promise.resolve({ integrationKey: "external_messaging" }),
        searchParams: Promise.resolve({
          orgId: "org_1",
          returnTo: "/console/digital-employees/employee_1",
        }),
      })
    ).rejects.toThrow("redirect:/console/digital-employees/employee_1");
  });
});
