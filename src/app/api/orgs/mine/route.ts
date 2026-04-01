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

  const memberships = await db
    .select({
      id: orgs.id,
      name: orgs.name,
      code: orgs.code,
      industry: orgs.industry,
      scale: orgs.scale,
      role: orgMembers.role,
    })
    .from(orgMembers)
    .innerJoin(orgs, eq(orgMembers.orgId, orgs.id))
    .where(eq(orgMembers.userId, user.id));

  return NextResponse.json({ orgs: memberships });
}
