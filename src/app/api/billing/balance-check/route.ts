import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { orgMembers, orgBalance } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { getExpiryWarning } from "@/lib/billing/expiry-warning";

export async function GET() {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Find user's org
  const [binding] = await db
    .select({ orgId: orgMembers.orgId })
    .from(orgMembers)
    .where(eq(orgMembers.userId, user.id));

  if (!binding) {
    return new Response(null, { status: 204 }); // No org = no billing
  }

  const [bal] = await db
    .select({
      balance: orgBalance.balance,
      quotaBalance: orgBalance.quotaBalance,
    })
    .from(orgBalance)
    .where(eq(orgBalance.orgId, binding.orgId));

  if (!bal) {
    return new Response(null, { status: 204 }); // No balance record
  }

  const expiryWarning = await getExpiryWarning(binding.orgId);

  return NextResponse.json({
    balance: bal.balance,
    quotaBalance: bal.quotaBalance,
    expiryWarning: expiryWarning
      ? {
          daysRemaining: expiryWarning.daysRemaining,
          endDate: expiryWarning.endDate.toISOString(),
          planName: expiryWarning.planName,
        }
      : null,
  });
}
