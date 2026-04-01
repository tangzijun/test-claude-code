import { addMonths, addYears, differenceInCalendarDays } from "date-fns";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  orgBalance,
  orgMembers,
  orgSubscriptions,
  orgTransactions,
  paymentOrders,
  plans,
} from "@/lib/db/schema";

type SubscriptionCycle = "monthly" | "yearly";

type SubscriptionOrderMetadata = {
  planId: string;
  cycle: SubscriptionCycle;
  createdBy: string;
  planSnapshot: {
    name: string;
    monthlyPrice: string;
    yearlyPrice: string;
    monthlyQuota: string;
  };
};

export function canManageSubscription(role: string | null | undefined) {
  return role === "owner" || role === "admin";
}

export async function getSubscriptionMembership(userId: string) {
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

export async function getSubscriptionMembershipForOrg(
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

export function getSubscriptionEndDate(params: {
  cycle: SubscriptionCycle;
  now: Date;
}) {
  return params.cycle === "yearly"
    ? addYears(params.now, 1)
    : addMonths(params.now, 1);
}

export function calculateRemainingSubscriptionValue(params: {
  price: string | number;
  cycle: SubscriptionCycle;
  now: Date;
  endDate: Date;
}) {
  const totalDays = params.cycle === "yearly" ? 365 : 30;
  const remainingDays = Math.max(
    0,
    differenceInCalendarDays(params.endDate, params.now)
  );

  if (remainingDays <= 0) {
    return "0.00";
  }

  const price = Number(params.price);
  const rawValue = (price / totalDays) * remainingDays;
  const floored = Math.floor(rawValue * 100) / 100;

  return floored.toFixed(2);
}

export async function listActivePlans() {
  return db
    .select({
      id: plans.id,
      name: plans.name,
      description: plans.description,
      monthlyPrice: plans.monthlyPrice,
      yearlyPrice: plans.yearlyPrice,
      monthlyQuota: plans.monthlyQuota,
      status: plans.status,
      sortOrder: plans.sortOrder,
    })
    .from(plans)
    .where(eq(plans.status, "active"))
    .orderBy(plans.sortOrder, plans.createdAt);
}

export async function createSubscriptionOrder(params: {
  orgId: string;
  planId: string;
  cycle: SubscriptionCycle;
  userId: string;
}) {
  const { orgId, planId, cycle, userId } = params;
  const [plan] = await db.select().from(plans).where(eq(plans.id, planId)).limit(1);

  if (!plan || plan.status !== "active") {
    throw new Error("Plan not found");
  }

  const amount =
    cycle === "yearly"
      ? Number(plan.yearlyPrice).toFixed(2)
      : Number(plan.monthlyPrice).toFixed(2);
  const orderId = crypto.randomUUID();
  const metadata: SubscriptionOrderMetadata = {
    planId,
    cycle,
    createdBy: userId,
    planSnapshot: {
      name: plan.name,
      monthlyPrice: String(plan.monthlyPrice),
      yearlyPrice: String(plan.yearlyPrice),
      monthlyQuota: String(plan.monthlyQuota),
    },
  };

  await db.insert(paymentOrders).values({
    id: orderId,
    orgId,
    type: "subscription",
    amount,
    status: "pending",
    paymentMethod: "alipay",
    metadata,
    updatedAt: new Date(),
  });

  return {
    orderId,
    amount: Number(amount),
    planName: plan.name,
    cycle,
  };
}

export async function getSubscriptionOrderForUser(params: {
  orderId: string;
  userId: string;
}) {
  const membership = await getSubscriptionMembership(params.userId);

  if (!membership || !canManageSubscription(membership.role)) {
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
        eq(paymentOrders.id, params.orderId),
        eq(paymentOrders.orgId, membership.orgId),
        eq(paymentOrders.type, "subscription")
      )
    )
    .limit(1);

  return order ?? null;
}

export async function assignOrgSubscription(params: {
  orgId: string;
  planId: string;
  cycle: SubscriptionCycle;
  operatorUserId: string | null;
  description?: string;
  now?: Date;
}) {
  const now = params.now ?? new Date();

  return db.transaction(async (tx) => {
    await tx
      .update(orgSubscriptions)
      .set({ status: "expired" })
      .where(
        and(
          eq(orgSubscriptions.orgId, params.orgId),
          eq(orgSubscriptions.status, "active")
        )
      );

    const [plan] = await tx
      .select()
      .from(plans)
      .where(eq(plans.id, params.planId))
      .limit(1);

    if (!plan) {
      throw new Error("Plan not found");
    }

    const endDate = getSubscriptionEndDate({
      cycle: params.cycle,
      now,
    });

    await tx.insert(orgSubscriptions).values({
      orgId: params.orgId,
      planId: params.planId,
      cycle: params.cycle,
      startDate: now,
      endDate,
      status: "active",
    });

    let [balance] = await tx
      .select()
      .from(orgBalance)
      .where(eq(orgBalance.orgId, params.orgId))
      .for("update");

    if (!balance) {
      await tx.insert(orgBalance).values({
        orgId: params.orgId,
        balance: "0",
        quotaBalance: "0",
      });
      [balance] = await tx
        .select()
        .from(orgBalance)
        .where(eq(orgBalance.orgId, params.orgId))
        .for("update");
    }

    if (!balance) {
      throw new Error("Org balance not found");
    }

    await tx
      .update(orgBalance)
      .set({
        quotaBalance: String(plan.monthlyQuota),
        quotaResetAt: addMonths(now, 1),
        updatedAt: now,
      })
      .where(eq(orgBalance.orgId, params.orgId));

    const price =
      params.cycle === "yearly"
        ? String(plan.yearlyPrice)
        : String(plan.monthlyPrice);

    await tx.insert(orgTransactions).values({
      orgId: params.orgId,
      type: "subscribe",
      amount: price,
      balanceBefore: balance.balance,
      balanceAfter: balance.balance,
      quotaBalanceBefore: balance.quotaBalance,
      quotaBalanceAfter: String(plan.monthlyQuota),
      description:
        params.description ??
        `分配套餐: ${plan.name} (${params.cycle === "yearly" ? "年付" : "月付"})`,
      operatorUserId: params.operatorUserId,
    });
  });
}

export async function settleSubscriptionOrder(params: {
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
      throw new Error("Subscription order not found");
    }

    if (order.type !== "subscription" || order.paymentMethod !== "alipay") {
      throw new Error("Invalid subscription order");
    }

    if (order.status === "paid") {
      return { idempotent: true as const, orderId: order.id };
    }

    if (order.status !== "pending") {
      throw new Error(
        `Subscription order status ${order.status} cannot be settled`
      );
    }

    const orderAmount = Number(order.amount);
    if (Math.abs(orderAmount - amount) > 0.000001) {
      throw new Error("Subscription amount mismatch");
    }

    const metadata = order.metadata as SubscriptionOrderMetadata | null;
    if (!metadata?.planId || !metadata?.cycle || !metadata.createdBy) {
      throw new Error("Subscription order metadata is invalid");
    }

    const [plan] = await tx
      .select()
      .from(plans)
      .where(eq(plans.id, metadata.planId))
      .limit(1);

    if (!plan) {
      throw new Error("Plan not found");
    }

    let [balanceRow] = await tx
      .select()
      .from(orgBalance)
      .where(eq(orgBalance.orgId, order.orgId))
      .for("update");

    if (!balanceRow) {
      await tx.insert(orgBalance).values({
        orgId: order.orgId,
        balance: "0",
        quotaBalance: "0",
      });
      [balanceRow] = await tx
        .select()
        .from(orgBalance)
        .where(eq(orgBalance.orgId, order.orgId))
        .for("update");
    }

    if (!balanceRow) {
      throw new Error("Org balance not found");
    }

    const [currentSubscription] = await tx
      .select({
        id: orgSubscriptions.id,
        planId: orgSubscriptions.planId,
        cycle: orgSubscriptions.cycle,
        endDate: orgSubscriptions.endDate,
        planName: plans.name,
        monthlyPrice: plans.monthlyPrice,
        yearlyPrice: plans.yearlyPrice,
      })
      .from(orgSubscriptions)
      .innerJoin(plans, eq(orgSubscriptions.planId, plans.id))
      .where(
        and(
          eq(orgSubscriptions.orgId, order.orgId),
          eq(orgSubscriptions.status, "active")
        )
      )
      .for("update")
      .limit(1);

    const settlementTime = paidAt ?? new Date();
    const currentBalance = Number(balanceRow.balance);
    const currentQuotaBalance = Number(balanceRow.quotaBalance);
    let refundAmount = 0;
    let newBalance = currentBalance;

    if (currentSubscription) {
      const currentPlanPrice =
        currentSubscription.cycle === "yearly"
          ? String(currentSubscription.yearlyPrice)
          : String(currentSubscription.monthlyPrice);

      refundAmount = Number(
        calculateRemainingSubscriptionValue({
          price: currentPlanPrice,
          cycle: currentSubscription.cycle as SubscriptionCycle,
          now: settlementTime,
          endDate: currentSubscription.endDate,
        })
      );

      await tx
        .update(orgSubscriptions)
        .set({ status: "expired" })
        .where(eq(orgSubscriptions.id, currentSubscription.id));

      if (refundAmount > 0) {
        newBalance += refundAmount;
        await tx.insert(orgTransactions).values({
          orgId: order.orgId,
          type: "refund",
          amount: refundAmount.toFixed(8),
          balanceBefore: currentBalance.toFixed(8),
          balanceAfter: newBalance.toFixed(8),
          quotaBalanceBefore: currentQuotaBalance.toFixed(8),
          quotaBalanceAfter: currentQuotaBalance.toFixed(8),
          description: `切换套餐返还: ${currentSubscription.planName}`,
          paymentMethod: "system",
          operatorUserId: metadata.createdBy,
        });
      }
    }

    const endDate = getSubscriptionEndDate({
      cycle: metadata.cycle,
      now: settlementTime,
    });

    await tx.insert(orgSubscriptions).values({
      orgId: order.orgId,
      planId: metadata.planId,
      cycle: metadata.cycle,
      startDate: settlementTime,
      endDate,
      status: "active",
    });

    await tx
      .update(orgBalance)
      .set({
        balance: newBalance.toFixed(8),
        quotaBalance: String(plan.monthlyQuota),
        quotaResetAt: addMonths(settlementTime, 1),
        updatedAt: settlementTime,
      })
      .where(eq(orgBalance.id, balanceRow.id));

    await tx
      .update(paymentOrders)
      .set({
        status: "paid",
        tradeNo,
        paidAt: settlementTime,
        updatedAt: settlementTime,
      })
      .where(eq(paymentOrders.id, order.id));

    await tx.insert(orgTransactions).values({
      orgId: order.orgId,
      type: "subscribe",
      amount: orderAmount.toFixed(8),
      balanceBefore: newBalance.toFixed(8),
      balanceAfter: newBalance.toFixed(8),
      quotaBalanceBefore: currentQuotaBalance.toFixed(8),
      quotaBalanceAfter: String(plan.monthlyQuota),
      description: `支付宝开通套餐: ${plan.name} (${metadata.cycle === "yearly" ? "年付" : "月付"})`,
      paymentMethod: "alipay",
      paymentTradeNo: tradeNo,
      operatorUserId: metadata.createdBy,
    });

    return {
      idempotent: false as const,
      orderId: order.id,
      refundAmount: refundAmount.toFixed(2),
    };
  });
}
