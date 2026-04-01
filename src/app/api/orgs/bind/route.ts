import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { orgs, orgMembers } from "@/lib/db/schema";
import { getUser } from "@/lib/auth-server";

export async function POST(req: Request) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { code } = await req.json();
  if (!code?.trim()) {
    return NextResponse.json(
      { error: "邀请码不能为空" },
      { status: 400 }
    );
  }

  // Check if already bound
  const existing = await db
    .select()
    .from(orgMembers)
    .where(eq(orgMembers.userId, user.id));

  if (existing.length > 0) {
    return NextResponse.json(
      { error: "您已绑定邀请码" },
      { status: 400 }
    );
  }

  // Find org
  const [org] = await db
    .select()
    .from(orgs)
    .where(eq(orgs.code, code.trim().toUpperCase()));

  if (!org) {
    return NextResponse.json(
      { error: "邀请码无效" },
      { status: 400 }
    );
  }

  // Create binding
  await db.insert(orgMembers).values({
    userId: user.id,
    orgId: org.id,
    role: "member",
  });

  return NextResponse.json({ success: true });
}
