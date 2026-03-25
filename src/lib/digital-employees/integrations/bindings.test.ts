import { afterEach, beforeEach, describe, expect, it, mock } from "bun:test";

const selectResults: unknown[][] = [];
const insertedValues: unknown[] = [];
const duplicateUpdateValues: unknown[] = [];

const select = mock(() => {
  const result = selectResults.shift() ?? [];
  const chain = {
    from: mock(() => chain),
    where: mock(() => chain),
    orderBy: mock(async () => result),
    then: (resolve: (value: unknown[]) => unknown) => Promise.resolve(resolve(result)),
  };

  return chain;
});

const insert = mock(() => ({
  values: mock((payload: unknown) => {
    insertedValues.push(payload);

    return {
      onDuplicateKeyUpdate: mock((payload: unknown) => {
        duplicateUpdateValues.push(payload);
        return Promise.resolve();
      }),
    };
  }),
}));

const db = {
  insert,
  select,
};

mock.module("@/lib/db", () => ({
  db,
}));

const bindingsModulePromise = import("@/lib/digital-employees/integrations/bindings");

describe("managed integration bindings service", () => {
  beforeEach(() => {
    selectResults.length = 0;
    insertedValues.length = 0;
    duplicateUpdateValues.length = 0;
  });

  afterEach(() => {
    select.mockClear();
    insert.mockClear();
  });

  it("lists tool bindings for a digital employee within the org scope", async () => {
    selectResults.push([
      {
        id: "binding_1",
        employeeId: "employee_1",
        orgId: "org_1",
        installationId: "install_1",
        toolKey: "external.message.send",
        status: "enabled",
        executionPolicy: "draft_only",
        triggerPolicy: "admin_only",
        createdBy: "user_1",
        createdAt: new Date("2026-03-21T00:00:00.000Z"),
        updatedAt: new Date("2026-03-21T00:00:00.000Z"),
      },
    ]);

    const { listDigitalEmployeeToolBindings } = await bindingsModulePromise;
    const result = await listDigitalEmployeeToolBindings({
      employeeId: "employee_1",
      orgId: "org_1",
    });

    expect(result).toEqual([
      {
        id: "binding_1",
        employeeId: "employee_1",
        orgId: "org_1",
        installationId: "install_1",
        toolKey: "external.message.send",
        status: "enabled",
        executionPolicy: "draft_only",
        triggerPolicy: "admin_only",
        createdBy: "user_1",
        createdAt: new Date("2026-03-21T00:00:00.000Z"),
        updatedAt: new Date("2026-03-21T00:00:00.000Z"),
      },
    ]);
  });

  it("upserts a tool binding for a digital employee", async () => {
    selectResults.push([{ id: "employee_1" }], [{ id: "install_1" }]);
    const { saveDigitalEmployeeToolBinding } = await bindingsModulePromise;

    const result = await saveDigitalEmployeeToolBinding({
      employeeId: "employee_1",
      orgId: "org_1",
      installationId: "install_1",
      toolKey: "external.message.send",
      status: "enabled",
      executionPolicy: "allow_execute",
      triggerPolicy: "runtime_allowed",
      createdBy: "user_1",
    });

    expect(result).toEqual({
      employeeId: "employee_1",
      installationId: "install_1",
      toolKey: "external.message.send",
      status: "enabled",
      executionPolicy: "allow_execute",
      triggerPolicy: "runtime_allowed",
    });
    expect(insertedValues[0]).toEqual(
      expect.objectContaining({
        employeeId: "employee_1",
        orgId: "org_1",
        installationId: "install_1",
        toolKey: "external.message.send",
        status: "enabled",
        executionPolicy: "allow_execute",
        triggerPolicy: "runtime_allowed",
        createdBy: "user_1",
      })
    );
    expect(duplicateUpdateValues[0]).toEqual(
      expect.objectContaining({
        set: expect.objectContaining({
          installationId: "install_1",
          status: "enabled",
          executionPolicy: "allow_execute",
          triggerPolicy: "runtime_allowed",
        }),
      })
    );
  });

  it("throws when the employee is not in the target org", async () => {
    selectResults.push([]);
    const { saveDigitalEmployeeToolBinding } = await bindingsModulePromise;

    await expect(
      saveDigitalEmployeeToolBinding({
        employeeId: "employee_1",
        orgId: "org_1",
        installationId: "install_1",
        toolKey: "external.message.send",
        status: "enabled",
        executionPolicy: "allow_execute",
        triggerPolicy: "runtime_allowed",
        createdBy: "user_1",
      })
    ).rejects.toThrow("digital employee does not belong to the target org");
  });

  it("throws when the installation is not in the target org", async () => {
    selectResults.push([{ id: "employee_1" }], []);
    const { saveDigitalEmployeeToolBinding } = await bindingsModulePromise;

    await expect(
      saveDigitalEmployeeToolBinding({
        employeeId: "employee_1",
        orgId: "org_1",
        installationId: "install_1",
        toolKey: "external.message.send",
        status: "enabled",
        executionPolicy: "allow_execute",
        triggerPolicy: "runtime_allowed",
        createdBy: "user_1",
      })
    ).rejects.toThrow("managed integration installation does not belong to the target org");
  });
});
