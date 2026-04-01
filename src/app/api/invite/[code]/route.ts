import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { orgs, orgMembers } from "@/lib/db/schema";
import { eq, and, sql } from "drizzle-orm";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params;

  const [org] = await db
    .select({
      id: orgs.id,
      name: orgs.name,
      description: sql<string | null>`NULL`,
      memberCount: sql<number>`(
        SELECT COUNT(*) FROM org_members
        WHERE org_id = ${orgs.id}
      )`.mapWith(Number),
    })
    .from(orgs)
    .where(eq(orgs.code, code));

  if (!org) {
    return NextResponse.json(
      { error: "邀请链接无效或已过期" },
      { status: 404 }
    );
  }

  // Check if user is logged in
  const user = await getUser();
  if (!user) {
    // Return team info without membership status
    return NextResponse.json({
      orgId: org.id,
      orgName: org.name,
      orgDescription: org.description,
      memberCount: org.memberCount,
      needsLogin: true,
    });
  }

  // Check if already a member
  const [membership] = await db
    .select()
    .from(orgMembers)
    .where(
      and(
        eq(orgMembers.orgId, org.id),
        eq(orgMembers.userId, user.id)
      )
    );

  return NextResponse.json({
    orgId: org.id,
    orgName: org.name,
    orgDescription: org.description,
    memberCount: org.memberCount,
    alreadyMember: !!membership,
  });
}
