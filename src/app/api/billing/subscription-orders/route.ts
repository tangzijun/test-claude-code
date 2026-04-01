import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth-server";
import {
  canManageSubscription,
  createSubscriptionOrder,
  getSubscriptionMembershipForOrg,
} from "@/lib/billing/subscription";
import {
  AlipayConfigError,
  assertAlipayConfig,
  createAlipayPagePayUrl,
} from "@/lib/payment/alipay";

export async function POST(req: Request) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const orgId = body?.orgId;
  const planId = body?.planId;
  const cycle = body?.cycle;

  if (!orgId || !planId || (cycle !== "monthly" && cycle !== "yearly")) {
    return NextResponse.json(
      { error: "orgId, planId and cycle are required" },
      { status: 400 }
    );
  }

  const membership = await getSubscriptionMembershipForOrg(user.id, orgId);
  if (!membership || !canManageSubscription(membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    assertAlipayConfig();

    const order = await createSubscriptionOrder({
      orgId,
      planId,
      cycle,
      userId: user.id,
    });

    const paymentUrl = createAlipayPagePayUrl({
      outTradeNo: order.orderId,
      amount: order.amount,
      subject: `数字分身企业套餐 ${order.planName} (${cycle === "yearly" ? "年付" : "月付"})`,
      returnQueryKey: "subscriptionOrderId",
    });

    return NextResponse.json({
      orderId: order.orderId,
      paymentUrl,
    });
  } catch (error) {
    console.error(
      "[billing/subscription-orders] Failed to create subscription order:",
      error
    );

    if (error instanceof AlipayConfigError) {
      return NextResponse.json(
        {
          error: `支付宝配置缺失: ${error.missingKeys.join(", ")}`,
          missingKeys: error.missingKeys,
        },
        { status: 503 }
      );
    }

    if (error instanceof Error && error.message === "Plan not found") {
      return NextResponse.json({ error: "套餐不存在或不可用" }, { status: 404 });
    }

    return NextResponse.json(
      { error: "创建套餐支付订单失败，请稍后重试" },
      { status: 500 }
    );
  }
}
