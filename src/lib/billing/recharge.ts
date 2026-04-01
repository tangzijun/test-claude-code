import { eq, and } from "drizzle-orm";
import { db } from "@/lib/db";
import { orgBalance, orgMembers, orgTransactions, paymentOrders } from "@/lib/db/schema";
import {
  type AllowedRechargeAmount,
} from "@/lib/billing/recharge-constants";

export async function getRechargeMembership(userId: string) {
  const [membership] = await db
    .select({
      orgId: orgMembers.orgId,
      role: orgMembers.role,
    })
    .from(orgMembers)
    .where(eq(orgMembers.userId, userId))
    .limit(1);

  return membership ?? null;
}

export async function getRechargeMembershipForOrg(
  userId: string,
  orgId: string
) {
  const [membership] = await db
    .select({
      orgId: orgMembers.orgId,
      role: orgMembers.role,
    })
    .from(orgMembers)
    .where(and(eq(orgMembers.userId, userId), eq(orgMembers.orgId, orgId)))
    .limit(1);

  return membership ?? null;
}

export function canManageRecharge(role: string | null | undefined) {
  return role === "owner" || role === "admin";
}

export function buildRechargeDescription(amount: number) {
  return `支付宝充值 ¥${amount.toFixed(2)}`;
}

export async function createRechargeOrder(params: {
  orgId: string;
  amount: AllowedRechargeAmount;
  userId: string;
}) {
  const { orgId, amount, userId } = params;
  const orderId = crypto.randomUUID();

  await db.insert(paymentOrders).values({
    id: orderId,
    orgId,
    type: "recharge",
    amount: amount.toFixed(2),
    status: "pending",
    paymentMethod: "alipay",
    metadata: {
      createdBy: userId,
      amount,
    },
    updatedAt: new Date(),
  });

  return orderId;
}

export async function getRechargeOrderForUser(params: {
  orderId: string;
  userId: string;
}) {
  const { orderId, userId } = params;
  const membership = await getRechargeMembership(userId);

  if (!membership || !canManageRecharge(membership.role)) {
    return null;
  }

  const [order] = await db
    .select({
      id: paymentOrders.id,
      orgId: paymentOrders.orgId,
      status: paymentOrders.status,
      paidAt: paymentOrders.paidAt,
    })
    .from(paymentOrders)
    .where(
      and(
        eq(paymentOrders.id, orderId),
        eq(paymentOrders.orgId, membership.orgId)
      )
    )
    .limit(1);

  return order ?? null;
}

export async function settleRechargeOrder(params: {
  orderId: string;
  tradeNo: string;
  amount: number;
  paidAt: Date | null;
}) {
  const { orderId, tradeNo, amount, paidAt } = params;

  return db.transaction(async (tx) => {
    const [order] = await tx
      .select({
        id: paymentOrders.id,
        orgId: paymentOrders.orgId,
        amount: paymentOrders.amount,
        status: paymentOrders.status,
        paymentMethod: paymentOrders.paymentMethod,
        type: paymentOrders.type,
        metadata: paymentOrders.metadata,
      })
      .from(paymentOrders)
      .where(eq(paymentOrders.id, orderId))
      .for("update")
      .limit(1);

    if (!order) {
      throw new Error("Recharge order not found");
    }

    if (order.type !== "recharge" || order.paymentMethod !== "alipay") {
      throw new Error("Invalid recharge order");
    }

    if (order.status === "paid") {
      return { idempotent: true as const, orderId: order.id };
    }

    if (order.status !== "pending") {
      throw new Error(`Recharge order status ${order.status} cannot be settled`);
    }

    const orderAmount = parseFloat(String(order.amount));
    if (Math.abs(orderAmount - amount) > 0.000001) {
      throw new Error("Recharge amount mismatch");
    }

    const [balanceRow] = await tx
      .select({
        id: orgBalance.id,
        balance: orgBalance.balance,
        quotaBalance: orgBalance.quotaBalance,
      })
      .from(orgBalance)
      .where(eq(orgBalance.orgId, order.orgId))
      .for("update")
      .limit(1);

    const currentBalance = balanceRow ? parseFloat(String(balanceRow.balance)) : 0;
    const currentQuotaBalance = balanceRow
      ? parseFloat(String(balanceRow.quotaBalance))
      : 0;
    const newBalance = currentBalance + amount;

    if (balanceRow) {
      await tx
        .update(orgBalance)
        .set({
          balance: newBalance.toFixed(8),
          updatedAt: new Date(),
        })
        .where(eq(orgBalance.id, balanceRow.id));
    } else {
      await tx.insert(orgBalance).values({
        orgId: order.orgId,
        balance: newBalance.toFixed(8),
        quotaBalance: "0",
        updatedAt: new Date(),
      });
    }

    await tx
      .update(paymentOrders)
      .set({
        status: "paid",
        tradeNo,
        paidAt: paidAt ?? new Date(),
        updatedAt: new Date(),
      })
      .where(eq(paymentOrders.id, order.id));

    const metadata = order.metadata as { createdBy?: string } | null;

    await tx.insert(orgTransactions).values({
      orgId: order.orgId,
      type: "recharge",
      amount: amount.toFixed(8),
      balanceBefore: currentBalance.toFixed(8),
      balanceAfter: newBalance.toFixed(8),
      quotaBalanceBefore: currentQuotaBalance.toFixed(8),
      quotaBalanceAfter: currentQuotaBalance.toFixed(8),
      description: buildRechargeDescription(amount),
      paymentMethod: "alipay",
      paymentTradeNo: tradeNo,
      operatorUserId: metadata?.createdBy ?? null,
    });

    return { idempotent: false as const, orderId: order.id };
  });
}
