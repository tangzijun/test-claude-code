import { settleRechargeOrder } from "@/lib/billing/recharge";
import { settleSubscriptionOrder } from "@/lib/billing/subscription";
import { db } from "@/lib/db";
import { paymentOrders } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { verifyAndParseAlipayNotify } from "@/lib/payment/alipay";

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const payload = Object.fromEntries(
      Array.from(formData.entries()).map(([key, value]) => [key, String(value)])
    );

    const notify = verifyAndParseAlipayNotify(payload);
    const [order] = await db
      .select({
        id: paymentOrders.id,
        type: paymentOrders.type,
      })
      .from(paymentOrders)
      .where(eq(paymentOrders.id, notify.outTradeNo))
      .limit(1);

    if (!order) {
      throw new Error(`Payment order not found: ${notify.outTradeNo}`);
    }

    if (order.type === "recharge") {
      await settleRechargeOrder({
        orderId: notify.outTradeNo,
        tradeNo: notify.tradeNo,
        amount: notify.amount,
        paidAt: notify.paidAt,
      });
    } else if (order.type === "subscription") {
      await settleSubscriptionOrder({
        orderId: notify.outTradeNo,
        tradeNo: notify.tradeNo,
        amount: notify.amount,
        paidAt: notify.paidAt,
      });
    } else {
      throw new Error(`Unsupported payment order type: ${order.type}`);
    }

    return new Response("success");
  } catch (error) {
    console.error("[payment/alipay/notify] Failed to settle recharge:", error);
    return new Response("failure", { status: 400 });
  }
}
