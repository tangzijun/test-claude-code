import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { orgs, orgMembers } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params;
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [org] = await db
    .select()
    .from(orgs)
    .where(eq(orgs.code, code));

  if (!org) {
    return NextResponse.json(
      { error: "邀请链接无效或已过期" },
      { status: 404 }
    );
  }

  // Check if already a member
  const [existing] = await db
    .select()
    .from(orgMembers)
    .where(
      and(
        eq(orgMembers.orgId, org.id),
        eq(orgMembers.userId, user.id)
      )
    );

  if (existing) {
    return NextResponse.json({ orgId: org.id, alreadyMember: true });
  }

  await db.insert(orgMembers).values({
    orgId: org.id,
    userId: user.id,
    role: "member",
  });

  return NextResponse.json({ orgId: org.id });
}
