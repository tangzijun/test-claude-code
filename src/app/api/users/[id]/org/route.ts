import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { orgMembers, orgs } from "@/lib/db/schema";
import { requirePermission } from "@/lib/admin-auth";

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requirePermission("canManageUsers");
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id: userId } = await params;
  const { orgId } = await req.json();

  if (!orgId) {
    return NextResponse.json(
      { error: "请选择邀请码" },
      { status: 400 }
    );
  }

  // Verify org exists
  const [org] = await db
    .select({ id: orgs.id })
    .from(orgs)
    .where(eq(orgs.id, orgId));

  if (!org) {
    return NextResponse.json(
      { error: "邀请码不存在" },
      { status: 404 }
    );
  }

  // Check if user already has a binding
  const [existing] = await db
    .select({ id: orgMembers.id })
    .from(orgMembers)
    .where(eq(orgMembers.userId, userId));

  if (existing) {
    // Update existing binding
    await db
      .update(orgMembers)
      .set({ orgId, boundAt: new Date() })
      .where(eq(orgMembers.userId, userId));
  } else {
    // Create new binding
    await db.insert(orgMembers).values({
      userId,
      orgId,
    });
  }

  return NextResponse.json({ success: true });
}
