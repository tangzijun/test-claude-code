import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { admins } from "@/lib/db/schema";
import { getSuperAdminUser } from "@/lib/admin-auth";

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const superAdmin = await getSuperAdminUser();
  if (!superAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const { canManageOrgs, canViewUsageStats, canManageIpWhitelist, canManageUsers, canManageTeams, canManageSkills, canViewConversationStats, canViewUserUsage, canManagePlans, canViewAiUsageLogs } =
    await req.json();

  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (canManageOrgs != null)
    updates.canManageOrgs = canManageOrgs;
  if (canViewUsageStats != null) updates.canViewUsageStats = canViewUsageStats;
  if (canManageIpWhitelist != null)
    updates.canManageIpWhitelist = canManageIpWhitelist;
  if (canManageUsers != null) updates.canManageUsers = canManageUsers;
  if (canManageTeams != null) updates.canManageTeams = canManageTeams;
  if (canManageSkills != null) updates.canManageSkills = canManageSkills;
  if (canViewConversationStats != null)
    updates.canViewConversationStats = canViewConversationStats;
  if (canViewUserUsage != null) updates.canViewUserUsage = canViewUserUsage;
  if (canManagePlans != null) updates.canManagePlans = canManagePlans;
  if (canViewAiUsageLogs != null) updates.canViewAiUsageLogs = canViewAiUsageLogs;

  await db.update(admins).set(updates).where(eq(admins.id, id));

  const [record] = await db.select().from(admins).where(eq(admins.id, id));
  return NextResponse.json(record);
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const superAdmin = await getSuperAdminUser();
  if (!superAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  await db.delete(admins).where(eq(admins.id, id));

  return NextResponse.json({ success: true });
}
