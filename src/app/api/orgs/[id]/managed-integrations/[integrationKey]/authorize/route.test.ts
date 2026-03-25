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
const completeManagedIntegrationAuthorization = mock(async () => {
  if (nextFailure) {
    throw nextFailure;
  }

  return {
    validation: {
      valid: true,
      healthState: "ok",
      grantedScopes: ["external.message.send", "external.report.fetch"],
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
  completeManagedIntegrationAuthorization,
}));

const routeModulePromise = import("./route");

describe("org managed integration authorize route", () => {
  afterEach(() => {
    currentAuth = {
      user: { id: "user_1" },
      isAdmin: false,
    };
    nextFailure = null;
    requireOrgOwnerOrAdmin.mockClear();
    completeManagedIntegrationAuthorization.mockClear();
  });

  it("returns forbidden when the viewer is not an org owner or admin", async () => {
    currentAuth = null;
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost", {
        method: "POST",
        body: JSON.stringify({ authorizationCode: "authorized-via-console" }),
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

  it("completes authorization for a managed integration", async () => {
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost", {
        method: "POST",
        body: JSON.stringify({ authorizationCode: "authorized-via-console" }),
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
        grantedScopes: ["external.message.send", "external.report.fetch"],
        errors: [],
      },
      setupStatus: {
        installationState: "ready",
        healthState: "ok",
        missingFields: [],
        nextAction: "none",
      },
    });
    expect(completeManagedIntegrationAuthorization).toHaveBeenCalledWith({
      orgId: "org_1",
      integrationKey: "external_messaging",
      authorizationCode: "authorized-via-console",
    });
  });

  it("maps unknown managed integrations to 404", async () => {
    nextFailure = new Error('managed integration "missing" is not installed');
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost", { method: "POST" }),
      {
        params: Promise.resolve({ id: "org_1", integrationKey: "missing" }),
      }
    );

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      error: 'managed integration "missing" is not installed',
    });
  });
});
