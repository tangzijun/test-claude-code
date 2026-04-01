import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth-server";
import {
  canManageRecharge,
  createRechargeOrder,
  getRechargeMembershipForOrg,
} from "@/lib/billing/recharge";
import { isAllowedRechargeAmount } from "@/lib/billing/recharge-constants";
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
  const amount = Number(body?.amount);
  if (!orgId) {
    return NextResponse.json({ error: "orgId is required" }, { status: 400 });
  }
  if (!Number.isFinite(amount) || !isAllowedRechargeAmount(amount)) {
    return NextResponse.json({ error: "充值金额不合法" }, { status: 400 });
  }

  const membership = await getRechargeMembershipForOrg(user.id, orgId);
  if (!membership || !canManageRecharge(membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    assertAlipayConfig();

    const orderId = await createRechargeOrder({
      orgId,
      amount,
      userId: user.id,
    });

    const paymentUrl = createAlipayPagePayUrl({
      outTradeNo: orderId,
      amount,
      subject: `数字分身企业充值 ¥${amount.toFixed(2)}`,
    });

    return NextResponse.json({
      orderId,
      paymentUrl,
    });
  } catch (error) {
    console.error("[billing/recharge-orders] Failed to create recharge order:", error);

    if (error instanceof AlipayConfigError) {
      return NextResponse.json(
        {
          error: `支付宝配置缺失: ${error.missingKeys.join(", ")}`,
          missingKeys: error.missingKeys,
        },
        { status: 503 }
      );
    }

    return NextResponse.json(
      { error: "创建支付订单失败，请稍后重试" },
      { status: 500 }
    );
  }
}
