import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { orgTransactions, orgs } from "@/lib/db/schema";
import { eq, desc, count } from "drizzle-orm";

export async function GET(request: NextRequest) {
  const admin = await requirePermission("canManageOrgs");
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const searchParams = request.nextUrl.searchParams;
  const orgId = searchParams.get("orgId");
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
  const pageSize = Math.min(100, Math.max(1, parseInt(searchParams.get("pageSize") || "20", 10)));
  const offset = (page - 1) * pageSize;

  const whereCondition = orgId ? eq(orgTransactions.orgId, orgId) : undefined;

  const [totalResult, list] = await Promise.all([
    db
      .select({ total: count() })
      .from(orgTransactions)
      .where(whereCondition),
    db
      .select({
        id: orgTransactions.id,
        orgId: orgTransactions.orgId,
        type: orgTransactions.type,
        amount: orgTransactions.amount,
        balanceBefore: orgTransactions.balanceBefore,
        balanceAfter: orgTransactions.balanceAfter,
        description: orgTransactions.description,
        operatorUserId: orgTransactions.operatorUserId,
        createdAt: orgTransactions.createdAt,
        orgName: orgs.name,
      })
      .from(orgTransactions)
      .leftJoin(orgs, eq(orgTransactions.orgId, orgs.id))
      .where(whereCondition)
      .orderBy(desc(orgTransactions.createdAt))
      .limit(pageSize)
      .offset(offset),
  ]);

  const total = totalResult[0]?.total ?? 0;
  const totalPages = Math.ceil(total / pageSize);

  return NextResponse.json({
    list,
    total,
    page,
    pageSize,
    totalPages,
  });
}
