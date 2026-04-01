import { afterEach, describe, expect, it, mock } from "bun:test";

describe("POST /api/billing/subscription-orders", () => {
  afterEach(() => {
    mock.restore();
  });

  it("requires an explicit orgId", async () => {
    mock.module("@/lib/auth-server", () => ({
      getUser: async () => ({ id: "user-1" }),
    }));
    mock.module("@/lib/billing/subscription", () => ({
      canManageSubscription: () => true,
      getSubscriptionMembershipForOrg: async () => ({ orgId: "org-1", role: "admin" }),
      createSubscriptionOrder: async () => ({
        orderId: "order-1",
        amount: 99,
        planName: "Pro",
      }),
    }));
    mock.module("@/lib/payment/alipay", () => ({
      AlipayConfigError: class extends Error {},
      assertAlipayConfig: () => undefined,
      createAlipayPagePayUrl: () => "https://pay.example.com",
    }));

    const { POST } = await import("@/app/api/billing/subscription-orders/route");
    const response = await POST(
      new Request("http://localhost/api/billing/subscription-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId: "plan-1", cycle: "monthly" }),
      })
    );

    expect(response.status).toBe(400);
  });

  it("rejects subscription creation when the user has no billing membership in the requested org", async () => {
    mock.module("@/lib/auth-server", () => ({
      getUser: async () => ({ id: "user-1" }),
    }));
    mock.module("@/lib/billing/subscription", () => ({
      canManageSubscription: () => true,
      getSubscriptionMembershipForOrg: async () => null,
      createSubscriptionOrder: async () => ({
        orderId: "order-1",
        amount: 99,
        planName: "Pro",
      }),
    }));
    mock.module("@/lib/payment/alipay", () => ({
      AlipayConfigError: class extends Error {},
      assertAlipayConfig: () => undefined,
      createAlipayPagePayUrl: () => "https://pay.example.com",
    }));

    const { POST } = await import("@/app/api/billing/subscription-orders/route");
    const response = await POST(
      new Request("http://localhost/api/billing/subscription-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orgId: "org-1", planId: "plan-1", cycle: "monthly" }),
      })
    );

    expect(response.status).toBe(403);
  });
});
