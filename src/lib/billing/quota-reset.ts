import { db } from "@/lib/db";
import { orgBalance, orgSubscriptions, plans } from "@/lib/db/schema";
import { eq, and, lte } from "drizzle-orm";

export async function resetExpiredQuotas(): Promise<number> {
  const now = new Date();

  // Find all orgBalance rows where quotaResetAt <= now,
  // joined with active subscriptions and their plans to get monthlyQuota
  const expiredRows = await db
    .select({
      balanceId: orgBalance.id,
      monthlyQuota: plans.monthlyQuota,
    })
    .from(orgBalance)
    .innerJoin(
      orgSubscriptions,
      and(
        eq(orgSubscriptions.orgId, orgBalance.orgId),
        eq(orgSubscriptions.status, "active")
      )
    )
    .innerJoin(plans, eq(plans.id, orgSubscriptions.planId))
    .where(lte(orgBalance.quotaResetAt, now));

  let resetCount = 0;

  for (const row of expiredRows) {
    const nextResetAt = new Date(now);
    nextResetAt.setMonth(nextResetAt.getMonth() + 1);

    await db
      .update(orgBalance)
      .set({
        quotaBalance: row.monthlyQuota,
        quotaResetAt: nextResetAt,
        updatedAt: now,
      })
      .where(eq(orgBalance.id, row.balanceId));

    resetCount++;
  }

  return resetCount;
}
