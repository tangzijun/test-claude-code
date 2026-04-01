import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { orgs } from "@/lib/db/schema";
import { requirePermission } from "@/lib/admin-auth";
import { requireOrgOwnerOrAdmin } from "@/lib/org-auth";

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const auth = await requireOrgOwnerOrAdmin(id);
  if (!auth) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { name, industry, scale } = await req.json();

  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (name != null) updates.name = name.trim();
  if (industry != null) updates.industry = industry;
  if (scale != null) updates.scale = scale;

  await db.update(orgs).set(updates).where(eq(orgs.id, id));

  const [record] = await db.select().from(orgs).where(eq(orgs.id, id));
  return NextResponse.json(record);
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requirePermission("canManageOrgs");
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  await db.delete(orgs).where(eq(orgs.id, id));

  return NextResponse.json({ success: true });
}
