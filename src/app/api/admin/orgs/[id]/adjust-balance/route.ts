import { NextRequest, NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { orgBalance, orgTransactions } from "@/lib/db/schema";
import { requirePermission } from "@/lib/admin-auth";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requirePermission("canManageOrgs");
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const { amount, description } = await req.json();

  if (typeof amount !== "number" || !description) {
    return NextResponse.json(
      { error: "amount (number) and description (string) are required" },
      { status: 400 }
    );
  }

  await db.transaction(async (tx) => {
    // Get or create balance record
    let [balance] = await tx
      .select()
      .from(orgBalance)
      .where(eq(orgBalance.orgId, id))
      .for("update");

    if (!balance) {
      await tx.insert(orgBalance).values({
        orgId: id,
        balance: "0",
        quotaBalance: "0",
      });
      [balance] = await tx
        .select()
        .from(orgBalance)
        .where(eq(orgBalance.orgId, id))
        .for("update");
    }

    const balanceBefore = balance.balance;
    const balanceAfter = String(
      parseFloat(balance.balance) + amount
    );

    // Update balance
    await tx
      .update(orgBalance)
      .set({
        balance: balanceAfter,
        updatedAt: new Date(),
      })
      .where(eq(orgBalance.orgId, id));

    // Record transaction
    await tx.insert(orgTransactions).values({
      orgId: id,
      type: "system",
      amount: String(amount),
      balanceBefore,
      balanceAfter,
      quotaBalanceBefore: balance.quotaBalance,
      quotaBalanceAfter: balance.quotaBalance, // adjust-balance doesn't change quota
      description,
      operatorUserId: admin.id,
    });
  });

  return NextResponse.json({ ok: true });
}
