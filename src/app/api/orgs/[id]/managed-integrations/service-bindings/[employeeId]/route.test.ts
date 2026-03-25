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
const listDigitalEmployeeServiceBindings = mock(async () => [
  {
    id: "svc_binding_1",
    employeeId: "employee_1",
    orgId: "org_1",
    integrationKey: "external_messaging",
    status: "enabled",
  },
]);
const saveDigitalEmployeeServiceBinding = mock(async () => ({
  employeeId: "employee_1",
  integrationKey: "external_messaging",
}));

mock.module("@/lib/org-auth", () => ({
  requireOrgOwnerOrAdmin,
}));

mock.module("@/lib/digital-employees/integrations/service-bindings", () => ({
  listDigitalEmployeeServiceBindings,
  saveDigitalEmployeeServiceBinding,
}));

const routeModulePromise = import("./route");

describe("org managed integration service bindings route", () => {
  afterEach(() => {
    currentAuth = {
      user: { id: "user_1" },
      isAdmin: false,
    };
    requireOrgOwnerOrAdmin.mockClear();
    listDigitalEmployeeServiceBindings.mockClear();
    saveDigitalEmployeeServiceBinding.mockClear();
  });

  it("returns service bindings for the employee", async () => {
    const { GET } = await routeModulePromise;

    const response = await GET(new Request("http://localhost") as never, {
      params: Promise.resolve({ id: "org_1", employeeId: "employee_1" }),
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      bindings: [
        expect.objectContaining({
          employeeId: "employee_1",
          integrationKey: "external_messaging",
          status: "enabled",
        }),
      ],
    });
    expect(listDigitalEmployeeServiceBindings).toHaveBeenCalledWith({
      employeeId: "employee_1",
      orgId: "org_1",
    });
  });

  it("saves a service binding for the employee", async () => {
    const { PUT } = await routeModulePromise;

    const response = await PUT(
      new Request("http://localhost", {
        method: "PUT",
        body: JSON.stringify({
          integrationKey: "external_messaging",
          status: "enabled",
        }),
      }),
      {
        params: Promise.resolve({ id: "org_1", employeeId: "employee_1" }),
      }
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      employeeId: "employee_1",
      integrationKey: "external_messaging",
    });
    expect(saveDigitalEmployeeServiceBinding).toHaveBeenCalledWith({
      employeeId: "employee_1",
      orgId: "org_1",
      integrationKey: "external_messaging",
      status: "enabled",
      createdBy: "user_1",
    });
  });

  it("returns not found when the employee is outside the org scope", async () => {
    saveDigitalEmployeeServiceBinding.mockRejectedValueOnce(
      new Error("digital employee does not belong to the target org")
    );
    const { PUT } = await routeModulePromise;

    const response = await PUT(
      new Request("http://localhost", {
        method: "PUT",
        body: JSON.stringify({
          integrationKey: "external_messaging",
          status: "enabled",
        }),
      }),
      {
        params: Promise.resolve({ id: "org_1", employeeId: "employee_2" }),
      }
    );

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      error: "digital employee does not belong to the target org",
    });
  });
});
