import { afterEach, beforeEach, describe, expect, it, mock } from "bun:test";

let currentAdmin: { id: string } | null = { id: "admin_1" };
const where = mock(async () => [{ id: "catalog_1" }]);
const from = mock(() => ({ where }));
const select = mock(() => ({ from }));
const updateWhere = mock(async () => undefined);
const updateSet = mock(() => ({ where: updateWhere }));
const update = mock(() => ({ set: updateSet }));

mock.module("@/lib/admin-auth", () => ({
  getSuperAdminUser: mock(async () => currentAdmin),
}));

mock.module("@/lib/db", () => ({
  db: {
    select,
    update,
  },
}));

const routeModulePromise = import("./route");

describe("admin managed integration detail route", () => {
  beforeEach(() => {
    currentAdmin = { id: "admin_1" };
    where.mockClear();
    from.mockClear();
    select.mockClear();
    updateWhere.mockClear();
    updateSet.mockClear();
    update.mockClear();
  });

  afterEach(() => {
    from.mockClear();
    select.mockClear();
    updateSet.mockClear();
    update.mockClear();
  });

  it("returns forbidden for non super admins", async () => {
    currentAdmin = null;
    const { PATCH } = await routeModulePromise;

    const res = await PATCH(
      new Request("http://localhost/api/admin/managed-integrations/dingtalk", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      }),
      { params: Promise.resolve({ integrationKey: "dingtalk" }) }
    );

    expect(res.status).toBe(403);
  });

  it("updates a catalog entry", async () => {
    const { PATCH } = await routeModulePromise;

    const res = await PATCH(
      new Request("http://localhost/api/admin/managed-integrations/dingtalk", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: "钉钉 MCP",
          description: "企业消息与日报",
          endpoint: "http://localhost:4318",
          status: "disabled",
        }),
      }),
      { params: Promise.resolve({ integrationKey: "dingtalk" }) }
    );

    expect(res.status).toBe(200);
    expect(updateSet).toHaveBeenCalledWith(
      expect.objectContaining({
        displayName: "钉钉 MCP",
        description: "企业消息与日报",
        endpoint: "http://localhost:4318",
        status: "disabled",
      })
    );
  });
});
