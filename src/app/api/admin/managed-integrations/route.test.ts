import { afterEach, beforeEach, describe, expect, it, mock } from "bun:test";

let currentAdmin: { id: string } | null = { id: "admin_1" };
const orderBy = mock(async () => []);
const from = mock(() => ({ orderBy }));
const select = mock(() => ({ from }));
const insertValues = mock(async () => undefined);
const insert = mock(() => ({ values: insertValues }));

mock.module("@/lib/admin-auth", () => ({
  getSuperAdminUser: mock(async () => currentAdmin),
}));

mock.module("@/lib/db", () => ({
  db: {
    select,
    insert,
  },
}));

const routeModulePromise = import("./route");

describe("admin managed integrations route", () => {
  beforeEach(() => {
    currentAdmin = { id: "admin_1" };
    orderBy.mockReset();
    from.mockClear();
    select.mockClear();
    insert.mockClear();
    insertValues.mockReset();
  });

  afterEach(() => {
    from.mockClear();
    select.mockClear();
    insert.mockClear();
  });

  it("returns forbidden for non super admins", async () => {
    currentAdmin = null;
    const { GET } = await routeModulePromise;

    const res = await GET();
    expect(res.status).toBe(403);
  });

  it("lists catalog entries for super admins", async () => {
    orderBy.mockResolvedValueOnce([
      {
        id: "catalog_1",
        integrationKey: "dingtalk",
      },
    ]);
    const { GET } = await routeModulePromise;

    const res = await GET();
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({
      list: [expect.objectContaining({ integrationKey: "dingtalk" })],
    });
  });

  it("creates a catalog entry", async () => {
    const { POST } = await routeModulePromise;

    const res = await POST(
      new Request("http://localhost/api/admin/managed-integrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          integrationKey: "dingtalk",
          displayName: "钉钉 MCP",
          description: "企业消息与日报",
          endpoint: "http://localhost:4318",
        }),
      })
    );

    expect(res.status).toBe(201);
    expect(insertValues).toHaveBeenCalledWith(
      expect.objectContaining({
        integrationKey: "dingtalk",
        displayName: "钉钉 MCP",
        description: "企业消息与日报",
        endpoint: "http://localhost:4318",
        status: "active",
      })
    );
  });
});
