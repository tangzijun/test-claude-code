import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { orgMembers, orgs } from "@/lib/db/schema";

export async function hasValidOrgBinding(userId: string): Promise<boolean> {
  const bindings = await db
    .select({ id: orgMembers.id })
    .from(orgMembers)
    .innerJoin(orgs, eq(orgMembers.orgId, orgs.id))
    .where(eq(orgMembers.userId, userId))
    .limit(1);

  return bindings.length > 0;
}
