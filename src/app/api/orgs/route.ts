import { NextResponse } from "next/server";
import { eq, and, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { orgs, orgMembers, orgBalance, orgSubscriptions, plans, user } from "@/lib/db/schema";
import { requirePermission } from "@/lib/admin-auth";
import { generateCode } from "@/lib/utils/invite-code";

export async function GET() {
  const admin = await requirePermission("canManageOrgs");
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Subquery: find owner name for each org
  const ownerSubquery = db
    .select({
      orgId: orgMembers.orgId,
      ownerName: user.name,
    })
    .from(orgMembers)
    .innerJoin(user, eq(orgMembers.userId, user.id))
    .where(eq(orgMembers.role, "owner"))
    .as("owner_sq");

  const list = await db
    .select({
      id: orgs.id,
      name: orgs.name,
      code: orgs.code,
      createdAt: orgs.createdAt,
      ownerName: ownerSubquery.ownerName,
      bindCount: sql<number>`count(DISTINCT ${orgMembers.id})`,
      balance: orgBalance.balance,
      quotaBalance: orgBalance.quotaBalance,
      planName: plans.name,
      subscriptionEndDate: orgSubscriptions.endDate,
      subscriptionStatus: orgSubscriptions.status,
    })
    .from(orgs)
    .leftJoin(ownerSubquery, eq(orgs.id, ownerSubquery.orgId))
    .leftJoin(orgMembers, eq(orgs.id, orgMembers.orgId))
    .leftJoin(orgBalance, eq(orgs.id, orgBalance.orgId))
    .leftJoin(
      orgSubscriptions,
      and(eq(orgs.id, orgSubscriptions.orgId), eq(orgSubscriptions.status, "active"))
    )
    .leftJoin(plans, eq(orgSubscriptions.planId, plans.id))
    .groupBy(orgs.id, ownerSubquery.ownerName, orgBalance.balance, orgBalance.quotaBalance, plans.name, orgSubscriptions.endDate, orgSubscriptions.status)
    .orderBy(orgs.createdAt);

  return NextResponse.json({ list });
}

export async function POST(req: Request) {
  const admin = await requirePermission("canManageOrgs");
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { name } = await req.json();
  if (!name?.trim()) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }

  const code = generateCode();
  const id = crypto.randomUUID();

  await db.insert(orgs).values({
    id,
    name: name.trim(),
    code,
    createdBy: admin.id,
  });

  const [record] = await db
    .select()
    .from(orgs)
    .where(eq(orgs.id, id));

  return NextResponse.json(record);
}
