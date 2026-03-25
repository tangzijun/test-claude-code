import { NextRequest, NextResponse } from "next/server";
import { eq, and, count, desc } from "drizzle-orm";
import { db } from "@/lib/db";
import { orgMembers, orgTransactions } from "@/lib/db/schema";
import { getUser } from "@/lib/auth-server";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  // Check user belongs to this org
  const [membership] = await db
    .select({ id: orgMembers.id })
    .from(orgMembers)
    .where(and(eq(orgMembers.orgId, id), eq(orgMembers.userId, user.id)));

  if (!membership) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(searchParams.get("pageSize")) || 20));

  // Get total count
  const [{ total: totalCount }] = await db
    .select({ total: count() })
    .from(orgTransactions)
    .where(eq(orgTransactions.orgId, id));

  // Get paginated list
  const list = await db
    .select()
    .from(orgTransactions)
    .where(eq(orgTransactions.orgId, id))
    .orderBy(desc(orgTransactions.createdAt))
    .limit(pageSize)
    .offset((page - 1) * pageSize);

  return NextResponse.json({
    list,
    total: totalCount,
    page,
    pageSize,
    totalPages: Math.ceil(totalCount / pageSize),
  });
}
