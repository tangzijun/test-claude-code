import { db } from "@/lib/db";
import { orgSubscriptions, plans } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { differenceInDays } from "date-fns";

export type ExpiryWarning = {
  daysRemaining: number;
  endDate: Date;
  planName: string;
} | null;

/**
 * Check if org's active subscription is expiring within 7 days.
 * Returns warning info or null if no warning needed.
 */
export async function getExpiryWarning(orgId: string): Promise<ExpiryWarning> {
  const [sub] = await db
    .select({
      endDate: orgSubscriptions.endDate,
      planName: plans.name,
    })
    .from(orgSubscriptions)
    .innerJoin(plans, eq(orgSubscriptions.planId, plans.id))
    .where(
      and(
        eq(orgSubscriptions.orgId, orgId),
        eq(orgSubscriptions.status, "active")
      )
    );

  if (!sub) return null;

  const daysRemaining = differenceInDays(sub.endDate, new Date());

  if (daysRemaining > 7) return null;

  return {
    daysRemaining,
    endDate: sub.endDate,
    planName: sub.planName,
  };
}
