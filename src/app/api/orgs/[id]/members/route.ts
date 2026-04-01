import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { orgMembers, user as userTable } from "@/lib/db/schema";
import { requireOrgOwnerOrAdmin } from "@/lib/org-auth";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: orgId } = await params;
  const auth = await requireOrgOwnerOrAdmin(orgId);
  if (!auth) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const members = await db
    .select({
      userId: orgMembers.userId,
      role: orgMembers.role,
      boundAt: orgMembers.boundAt,
      name: userTable.name,
      phoneNumber: userTable.phoneNumber,
    })
    .from(orgMembers)
    .leftJoin(userTable, eq(orgMembers.userId, userTable.id))
    .where(eq(orgMembers.orgId, orgId));

  return NextResponse.json({ members });
}
