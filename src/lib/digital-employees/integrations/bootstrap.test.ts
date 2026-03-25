import { afterEach, beforeEach, describe, expect, it, mock } from "bun:test";

const insertedValues: unknown[] = [];
const duplicateUpdateValues: unknown[] = [];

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
    insert,
  },
}));

const bootstrapModulePromise = import("@/lib/digital-employees/integrations/bootstrap");

describe("managed integration bootstrap", () => {
  beforeEach(() => {
    insertedValues.length = 0;
    duplicateUpdateValues.length = 0;
    insert.mockClear();
  });

  afterEach(async () => {
    const { resetManagedIntegrationBootstrap } = await bootstrapModulePromise;
    resetManagedIntegrationBootstrap();
  });

  it("seeds the managed integrations catalog in development", async () => {
    const previousEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = "development";

    const { ensureManagedIntegrationBootstrap } = await bootstrapModulePromise;
    await ensureManagedIntegrationBootstrap();

    expect(insert).toHaveBeenCalledTimes(1);
    expect(insertedValues[0]).toEqual(
      expect.objectContaining({
        integrationKey: "external_messaging",
        displayName: "外部消息集成",
        endpoint: "http://localhost:4318",
        integrationMode: "managed",
        providerKind: "mcp",
        installExperience: "guided",
        status: "active",
      })
    );
    expect(duplicateUpdateValues[0]).toEqual(
      expect.objectContaining({
        set: expect.objectContaining({
          endpoint: "http://localhost:4318",
          displayName: "外部消息集成",
        }),
      })
    );

    process.env.NODE_ENV = previousEnv;
  });
});
