import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { orgs, orgMembers } from "@/lib/db/schema";
import { getUser } from "@/lib/auth-server";

export async function GET() {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [binding] = await db
    .select({
      orgId: orgMembers.orgId,
      role: orgMembers.role,
    })
    .from(orgMembers)
    .where(eq(orgMembers.userId, user.id));

  if (!binding) {
    return NextResponse.json(
      { error: "未绑定企业" },
      { status: 404 }
    );
  }

  const [org] = await db
    .select({
      id: orgs.id,
      name: orgs.name,
      code: orgs.code,
      industry: orgs.industry,
      scale: orgs.scale,
    })
    .from(orgs)
    .where(eq(orgs.id, binding.orgId));

  if (!org) {
    return NextResponse.json(
      { error: "企业不存在" },
      { status: 404 }
    );
  }

  return NextResponse.json({ org, role: binding.role });
}
