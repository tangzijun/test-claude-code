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

mock.module("@/lib/db", () => ({
  db: {
    select,
    insert,
  },
}));

const modulePromise = import("@/lib/digital-employees/integrations/service-bindings");

describe("managed integration employee service bindings", () => {
  beforeEach(() => {
    selectResults.length = 0;
    insertedValues.length = 0;
    duplicateUpdateValues.length = 0;
  });

  afterEach(() => {
    select.mockClear();
    insert.mockClear();
  });

  it("lists service bindings within org scope", async () => {
    selectResults.push([
      {
        id: "svc_binding_1",
        employeeId: "employee_1",
        orgId: "org_1",
        integrationKey: "external_messaging",
        status: "enabled",
        createdBy: "user_1",
        createdAt: new Date("2026-03-22T00:00:00.000Z"),
        updatedAt: new Date("2026-03-22T00:00:00.000Z"),
      },
    ]);

    const { listDigitalEmployeeServiceBindings } = await modulePromise;
    const result = await listDigitalEmployeeServiceBindings({
      employeeId: "employee_1",
      orgId: "org_1",
    });

    expect(result).toEqual([
      expect.objectContaining({
        id: "svc_binding_1",
        employeeId: "employee_1",
        orgId: "org_1",
        integrationKey: "external_messaging",
        status: "enabled",
      }),
    ]);
  });

  it("upserts a service binding after validating employee org membership", async () => {
    selectResults.push([{ id: "employee_1" }]);
    const { saveDigitalEmployeeServiceBinding } = await modulePromise;

    const result = await saveDigitalEmployeeServiceBinding({
      employeeId: "employee_1",
      orgId: "org_1",
      integrationKey: "external_messaging",
      status: "enabled",
      createdBy: "user_1",
    });

    expect(result).toEqual({
      employeeId: "employee_1",
      orgId: "org_1",
      integrationKey: "external_messaging",
      status: "enabled",
    });
    expect(insertedValues[0]).toEqual(
      expect.objectContaining({
        employeeId: "employee_1",
        orgId: "org_1",
        integrationKey: "external_messaging",
        status: "enabled",
        createdBy: "user_1",
      })
    );
  });

  it("throws when the employee is outside the org scope", async () => {
    selectResults.push([]);
    const { saveDigitalEmployeeServiceBinding } = await modulePromise;

    await expect(
      saveDigitalEmployeeServiceBinding({
        employeeId: "employee_1",
        orgId: "org_1",
        integrationKey: "external_messaging",
        status: "enabled",
        createdBy: "user_1",
      })
    ).rejects.toThrow("digital employee does not belong to the target org");
  });
});
