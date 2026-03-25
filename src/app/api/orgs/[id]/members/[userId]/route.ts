import { NextResponse } from "next/server";
import { eq, and } from "drizzle-orm";
import { db } from "@/lib/db";
import { orgMembers } from "@/lib/db/schema";
import { requireOrgOwnerOrAdmin } from "@/lib/org-auth";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string; userId: string }> }
) {
  const { id: orgId, userId: targetUserId } = await params;
  const auth = await requireOrgOwnerOrAdmin(orgId);
  if (!auth) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Cannot remove yourself if you're the owner
  if (auth.user.id === targetUserId) {
    return NextResponse.json(
      { error: "企业创建者不能移除自己" },
      { status: 400 }
    );
  }

  await db
    .delete(orgMembers)
    .where(
      and(eq(orgMembers.orgId, orgId), eq(orgMembers.userId, targetUserId))
    );

  return NextResponse.json({ success: true });
}
