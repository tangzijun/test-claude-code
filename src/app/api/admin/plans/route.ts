import { NextRequest, NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { plans } from "@/lib/db/schema";
import { requirePermission } from "@/lib/admin-auth";

export async function GET() {
  const admin = await requirePermission("canManagePlans");
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const list = await db
    .select()
    .from(plans)
    .orderBy(plans.sortOrder, sql`${plans.createdAt} DESC`);

  return NextResponse.json({ list });
}

export async function POST(req: NextRequest) {
  const admin = await requirePermission("canManagePlans");
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const { name, monthlyPrice, yearlyPrice, monthlyQuota, description, sortOrder } = body;

  if (!name || monthlyPrice == null || yearlyPrice == null || monthlyQuota == null) {
    return NextResponse.json(
      { error: "name, monthlyPrice, yearlyPrice, monthlyQuota are required" },
      { status: 400 }
    );
  }

  const id = crypto.randomUUID();

  await db.insert(plans).values({
    id,
    name,
    description: description ?? null,
    monthlyPrice: String(monthlyPrice),
    yearlyPrice: String(yearlyPrice),
    monthlyQuota: String(monthlyQuota),
    sortOrder: sortOrder ?? 0,
  });

  return NextResponse.json({ id }, { status: 201 });
}
