import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/admin-auth";
import { assignOrgSubscription } from "@/lib/billing/subscription";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requirePermission("canManageOrgs");
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id: orgId } = await params;
  const { planId, cycle } = await req.json();

  if (!planId || !cycle || !["monthly", "yearly"].includes(cycle)) {
    return NextResponse.json(
      { error: "planId and cycle ('monthly' | 'yearly') are required" },
      { status: 400 }
    );
  }

  await assignOrgSubscription({
    orgId,
    planId,
    cycle,
    operatorUserId: admin.id,
  });

  return NextResponse.json({ ok: true });
}
