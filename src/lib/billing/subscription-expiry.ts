import { db } from "@/lib/db";
import { orgSubscriptions, orgBalance } from "@/lib/db/schema";
import { eq, and, lte } from "drizzle-orm";

/**
 * Expire subscriptions that have passed their endDate.
 * Sets status to "expired" and clears quotaBalance to 0.
 * Intended to be called by a cron job (e.g. daily).
 */
export async function expireSubscriptions(): Promise<number> {
  const now = new Date();

  // Find active subscriptions past their end date
  const expired = await db
    .select({
      id: orgSubscriptions.id,
      orgId: orgSubscriptions.orgId,
    })
    .from(orgSubscriptions)
    .where(
      and(
        eq(orgSubscriptions.status, "active"),
        lte(orgSubscriptions.endDate, now)
      )
    );

  for (const sub of expired) {
    await db.transaction(async (tx) => {
      // Mark subscription as expired
      await tx
        .update(orgSubscriptions)
        .set({ status: "expired" })
        .where(eq(orgSubscriptions.id, sub.id));

      // Clear quota balance
      await tx
        .update(orgBalance)
        .set({
          quotaBalance: "0",
          quotaResetAt: null,
          updatedAt: now,
        })
        .where(eq(orgBalance.orgId, sub.orgId));
    });
  }

  return expired.length;
}
