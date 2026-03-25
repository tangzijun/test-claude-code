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
let nextFailure: unknown = null;

const requireOrgOwnerOrAdmin = mock(async () => currentAuth);
const listManagedIntegrationInstallationsForOrg = mock(async () => []);
const saveManagedIntegrationInstallation = mock(async () => {
  if (nextFailure) {
    throw nextFailure;
  }

  return {
    validation: {
      valid: true,
      healthState: "ok",
      grantedScopes: ["external.message.send"],
      errors: [],
    },
  };
});
const recheckManagedIntegrationInstallation = mock(async () => {
  if (nextFailure) {
    throw nextFailure;
  }

  return {
    validation: {
      valid: true,
      healthState: "ok",
      grantedScopes: ["external.message.send"],
      errors: [],
    },
    setupStatus: {
      installationState: "ready",
      healthState: "ok",
      missingFields: [],
      nextAction: "none",
    },
  };
});

mock.module("@/lib/org-auth", () => ({
  requireOrgOwnerOrAdmin,
}));

mock.module("@/lib/digital-employees/integrations/service", () => ({
  listManagedIntegrationInstallationsForOrg,
  saveManagedIntegrationInstallation,
  recheckManagedIntegrationInstallation,
}));

const routeModulePromise = import("./route");

describe("org managed integration detail route", () => {
  afterEach(() => {
    currentAuth = {
      user: { id: "user_1" },
      isAdmin: false,
    };
    nextFailure = null;
    requireOrgOwnerOrAdmin.mockClear();
    saveManagedIntegrationInstallation.mockClear();
    recheckManagedIntegrationInstallation.mockClear();
  });

  it("returns forbidden when the viewer is not an org owner or admin", async () => {
    currentAuth = null;
    const { PUT } = await routeModulePromise;

    const response = await PUT(
      new Request("http://localhost", {
        method: "PUT",
        body: JSON.stringify({
          authMode: "oauth",
          config: {
            clientId: "client_1",
            clientSecret: "secret_1",
          },
        }),
      }),
      {
        params: Promise.resolve({ id: "org_1", integrationKey: "external_messaging" }),
      }
    );

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "Forbidden",
    });
  });

  it("returns bad request when authMode or config is missing", async () => {
    const { PUT } = await routeModulePromise;

    const response = await PUT(
      new Request("http://localhost", {
        method: "PUT",
        body: JSON.stringify({}),
      }),
      {
        params: Promise.resolve({ id: "org_1", integrationKey: "external_messaging" }),
      }
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "authMode and config are required",
    });
  });

  it("saves a managed integration installation", async () => {
    const { PUT } = await routeModulePromise;

    const response = await PUT(
      new Request("http://localhost", {
        method: "PUT",
        body: JSON.stringify({
          authMode: "oauth",
          config: {
            clientId: "client_1",
            clientSecret: "secret_1",
          },
        }),
      }),
      {
        params: Promise.resolve({ id: "org_1", integrationKey: "external_messaging" }),
      }
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      validation: {
        valid: true,
        healthState: "ok",
        grantedScopes: ["external.message.send"],
        errors: [],
      },
    });
    expect(saveManagedIntegrationInstallation).toHaveBeenCalledWith({
      orgId: "org_1",
      integrationKey: "external_messaging",
      authMode: "oauth",
      config: {
        clientId: "client_1",
        clientSecret: "secret_1",
      },
      installedBy: "user_1",
    });
  });

  it("maps unknown managed integrations to 404", async () => {
    nextFailure = new Error('managed integration "missing" is not registered');
    const { PUT } = await routeModulePromise;

    const response = await PUT(
      new Request("http://localhost", {
        method: "PUT",
        body: JSON.stringify({
          authMode: "oauth",
          config: {
            clientId: "client_1",
          },
        }),
      }),
      {
        params: Promise.resolve({ id: "org_1", integrationKey: "missing" }),
      }
    );

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      error: 'managed integration "missing" is not registered',
    });
  });

  it("rechecks a managed integration installation", async () => {
    const { POST } = await routeModulePromise;

    const response = await POST(new Request("http://localhost", { method: "POST" }), {
      params: Promise.resolve({ id: "org_1", integrationKey: "external_messaging" }),
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      validation: {
        valid: true,
        healthState: "ok",
        grantedScopes: ["external.message.send"],
        errors: [],
      },
      setupStatus: {
        installationState: "ready",
        healthState: "ok",
        missingFields: [],
        nextAction: "none",
      },
    });
    expect(recheckManagedIntegrationInstallation).toHaveBeenCalledWith({
      orgId: "org_1",
      integrationKey: "external_messaging",
    });
  });
});
