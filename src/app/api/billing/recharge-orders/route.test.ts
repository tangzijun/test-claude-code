import { afterEach, describe, expect, it, mock } from "bun:test";

describe("POST /api/billing/recharge-orders", () => {
  afterEach(() => {
    mock.restore();
  });

  it("requires an explicit orgId", async () => {
    mock.module("@/lib/auth-server", () => ({
      getUser: async () => ({ id: "user-1" }),
    }));
    mock.module("@/lib/billing/recharge", () => ({
      canManageRecharge: () => true,
      getRechargeMembershipForOrg: async () => ({ orgId: "org-1", role: "admin" }),
      createRechargeOrder: async () => "order-1",
    }));
    mock.module("@/lib/billing/recharge-constants", () => ({
      isAllowedRechargeAmount: () => true,
    }));
    mock.module("@/lib/payment/alipay", () => ({
      AlipayConfigError: class extends Error {},
      assertAlipayConfig: () => undefined,
      createAlipayPagePayUrl: () => "https://pay.example.com",
    }));

    const { POST } = await import("@/app/api/billing/recharge-orders/route");
    const response = await POST(
      new Request("http://localhost/api/billing/recharge-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: 100 }),
      })
    );

    expect(response.status).toBe(400);
  });

  it("rejects recharge creation when the user has no recharge membership in the requested org", async () => {
    mock.module("@/lib/auth-server", () => ({
      getUser: async () => ({ id: "user-1" }),
    }));
    mock.module("@/lib/billing/recharge", () => ({
      canManageRecharge: () => true,
      getRechargeMembershipForOrg: async () => null,
      createRechargeOrder: async () => "order-1",
    }));
    mock.module("@/lib/billing/recharge-constants", () => ({
      isAllowedRechargeAmount: () => true,
    }));
    mock.module("@/lib/payment/alipay", () => ({
      AlipayConfigError: class extends Error {},
      assertAlipayConfig: () => undefined,
      createAlipayPagePayUrl: () => "https://pay.example.com",
    }));

    const { POST } = await import("@/app/api/billing/recharge-orders/route");
    const response = await POST(
      new Request("http://localhost/api/billing/recharge-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orgId: "org-1", amount: 100 }),
      })
    );

    expect(response.status).toBe(403);
  });
});
