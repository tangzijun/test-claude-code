import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { plans } from "@/lib/db/schema";
import { requirePermission } from "@/lib/admin-auth";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requirePermission("canManagePlans");
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const body = await req.json();

  const updateData: Record<string, unknown> = {
    updatedAt: new Date(),
  };

  if (body.name !== undefined) updateData.name = body.name;
  if (body.description !== undefined) updateData.description = body.description;
  if (body.monthlyPrice !== undefined) updateData.monthlyPrice = String(body.monthlyPrice);
  if (body.yearlyPrice !== undefined) updateData.yearlyPrice = String(body.yearlyPrice);
  if (body.monthlyQuota !== undefined) updateData.monthlyQuota = String(body.monthlyQuota);
  if (body.status !== undefined) updateData.status = body.status;
  if (body.sortOrder !== undefined) updateData.sortOrder = body.sortOrder;

  await db.update(plans).set(updateData).where(eq(plans.id, id));

  return NextResponse.json({ ok: true });
}
