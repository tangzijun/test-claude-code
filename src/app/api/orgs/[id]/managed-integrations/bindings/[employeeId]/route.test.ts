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
const listDigitalEmployeeToolBindings = mock(async () => [
  {
    id: "binding_1",
    employeeId: "employee_1",
    toolKey: "external.message.send",
    status: "enabled",
    executionPolicy: "draft_only",
    triggerPolicy: "admin_only",
  },
]);
const saveDigitalEmployeeToolBinding = mock(async () => ({
  employeeId: "employee_1",
  toolKey: "external.message.send",
}));

mock.module("@/lib/org-auth", () => ({
  requireOrgOwnerOrAdmin,
}));

mock.module("@/lib/digital-employees/integrations/bindings", () => ({
  listDigitalEmployeeToolBindings,
  saveDigitalEmployeeToolBinding,
}));

const routeModulePromise = import("./route");

describe("org managed integration bindings route", () => {
  afterEach(() => {
    currentAuth = {
      user: { id: "user_1" },
      isAdmin: false,
    };
    requireOrgOwnerOrAdmin.mockClear();
    listDigitalEmployeeToolBindings.mockClear();
    saveDigitalEmployeeToolBinding.mockClear();
  });

  it("returns forbidden when the viewer is not an org owner or admin", async () => {
    currentAuth = null;
    const { GET } = await routeModulePromise;

    const response = await GET(new Request("http://localhost") as never, {
      params: Promise.resolve({ id: "org_1", employeeId: "employee_1" }),
    });

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "Forbidden",
    });
  });

  it("returns the employee tool bindings", async () => {
    const { GET } = await routeModulePromise;

    const response = await GET(new Request("http://localhost") as never, {
      params: Promise.resolve({ id: "org_1", employeeId: "employee_1" }),
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      bindings: [
        {
          id: "binding_1",
          employeeId: "employee_1",
          toolKey: "external.message.send",
          status: "enabled",
          executionPolicy: "draft_only",
          triggerPolicy: "admin_only",
        },
      ],
    });
    expect(listDigitalEmployeeToolBindings).toHaveBeenCalledWith({
      employeeId: "employee_1",
      orgId: "org_1",
    });
  });

  it("returns bad request when binding payload is incomplete", async () => {
    const { PUT } = await routeModulePromise;

    const response = await PUT(
      new Request("http://localhost", {
        method: "PUT",
        body: JSON.stringify({}),
      }),
      {
        params: Promise.resolve({ id: "org_1", employeeId: "employee_1" }),
      }
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "installationId, toolKey, executionPolicy, triggerPolicy, and status are required",
    });
  });

  it("saves a tool binding for the employee", async () => {
    const { PUT } = await routeModulePromise;

    const response = await PUT(
      new Request("http://localhost", {
        method: "PUT",
        body: JSON.stringify({
          installationId: "install_1",
          toolKey: "external.message.send",
          executionPolicy: "allow_execute",
          triggerPolicy: "runtime_allowed",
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
      toolKey: "external.message.send",
    });
    expect(saveDigitalEmployeeToolBinding).toHaveBeenCalledWith({
      employeeId: "employee_1",
      orgId: "org_1",
      installationId: "install_1",
      toolKey: "external.message.send",
      executionPolicy: "allow_execute",
      triggerPolicy: "runtime_allowed",
      status: "enabled",
      createdBy: "user_1",
    });
  });

  it("returns not found when the employee is outside the org scope", async () => {
    saveDigitalEmployeeToolBinding.mockRejectedValueOnce(
      new Error("digital employee does not belong to the target org")
    );
    const { PUT } = await routeModulePromise;

    const response = await PUT(
      new Request("http://localhost", {
        method: "PUT",
        body: JSON.stringify({
          installationId: "install_1",
          toolKey: "external.message.send",
          executionPolicy: "allow_execute",
          triggerPolicy: "runtime_allowed",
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
