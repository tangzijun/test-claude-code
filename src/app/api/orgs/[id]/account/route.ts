import { NextRequest, NextResponse } from "next/server";
import { eq, and } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  orgMembers,
  orgBalance,
  orgSubscriptions,
  plans,
} from "@/lib/db/schema";
import { getUser } from "@/lib/auth-server";
import { listActivePlans } from "@/lib/billing/subscription";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  // Check user belongs to this org
  const [membership] = await db
    .select({ id: orgMembers.id })
    .from(orgMembers)
    .where(and(eq(orgMembers.orgId, id), eq(orgMembers.userId, user.id)));

  if (!membership) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Get balance
  const [balance] = await db
    .select()
    .from(orgBalance)
    .where(eq(orgBalance.orgId, id));

  // Get active subscription with plan details
  const [subscription] = await db
    .select({
      id: orgSubscriptions.id,
      planId: orgSubscriptions.planId,
      planName: plans.name,
      cycle: orgSubscriptions.cycle,
      startDate: orgSubscriptions.startDate,
      endDate: orgSubscriptions.endDate,
      status: orgSubscriptions.status,
      monthlyQuota: plans.monthlyQuota,
    })
    .from(orgSubscriptions)
    .innerJoin(plans, eq(orgSubscriptions.planId, plans.id))
    .where(
      and(
        eq(orgSubscriptions.orgId, id),
        eq(orgSubscriptions.status, "active")
      )
    )
    .limit(1);

  const activePlans = await listActivePlans();

  return NextResponse.json({
    balance: balance?.balance ?? "0",
    quotaBalance: balance?.quotaBalance ?? "0",
    quotaResetAt: balance?.quotaResetAt ?? null,
    subscription: subscription ?? null,
    plans: activePlans,
  });
}
