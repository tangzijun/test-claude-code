import { db } from "@/lib/db";
import { orgMembers, orgBalance, orgTransactions } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function getOrgForUser(
  userId: string
): Promise<string | null> {
  const rows = await db
    .select({ orgId: orgMembers.orgId })
    .from(orgMembers)
    .where(eq(orgMembers.userId, userId))
    .limit(1);

  return rows[0]?.orgId ?? null;
}

export async function checkBalance(
  orgId: string
): Promise<{ allowed: boolean; orgId: string }> {
  const rows = await db
    .select({
      balance: orgBalance.balance,
      quotaBalance: orgBalance.quotaBalance,
    })
    .from(orgBalance)
    .where(eq(orgBalance.orgId, orgId))
    .limit(1);

  if (!rows[0]) {
    return { allowed: false, orgId };
  }

  const total =
    parseFloat(rows[0].quotaBalance) + parseFloat(rows[0].balance);

  return { allowed: total > 0, orgId };
}

export async function deductCost(params: {
  orgId: string;
  cost: number;
  userId: string;
  description: string;
}): Promise<void> {
  const { orgId, cost, userId, description } = params;

  await db.transaction(async (tx) => {
    // Lock the balance row for update
    const rows = await tx
      .select({
        balance: orgBalance.balance,
        quotaBalance: orgBalance.quotaBalance,
      })
      .from(orgBalance)
      .where(eq(orgBalance.orgId, orgId))
      .for("update");

    if (!rows[0]) {
      throw new Error(`No balance record found for org ${orgId}`);
    }

    const currentQuota = parseFloat(rows[0].quotaBalance);
    const currentBalance = parseFloat(rows[0].balance);

    let newQuota: number;
    let newBalance: number;

    if (currentQuota >= cost) {
      // Quota covers the full cost
      newQuota = currentQuota - cost;
      newBalance = currentBalance;
    } else {
      // Quota partially covers; overflow deducted from balance
      const overflow = cost - currentQuota;
      newQuota = 0;
      newBalance = currentBalance - overflow;
    }

    // Update balance row
    await tx
      .update(orgBalance)
      .set({
        quotaBalance: newQuota.toFixed(8),
        balance: newBalance.toFixed(8),
        updatedAt: new Date(),
      })
      .where(eq(orgBalance.orgId, orgId));

    // Record the transaction
    await tx.insert(orgTransactions).values({
      orgId,
      type: "consume",
      amount: (-cost).toFixed(8),
      balanceBefore: currentBalance.toFixed(8),
      balanceAfter: newBalance.toFixed(8),
      quotaBalanceBefore: currentQuota.toFixed(8),
      quotaBalanceAfter: newQuota.toFixed(8),
      description,
      operatorUserId: userId,
    });
  });
}
