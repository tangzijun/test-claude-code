import { eq, and } from "drizzle-orm";
import { db } from "@/lib/db";
import { orgMembers } from "@/lib/db/schema";
import { getUser } from "@/lib/auth-server";
import { requirePermission } from "@/lib/admin-auth";

export async function getOrgRole(
  userId: string,
  orgId: string
): Promise<"owner" | "member" | null> {
  const [record] = await db
    .select({ role: orgMembers.role })
    .from(orgMembers)
    .where(and(eq(orgMembers.userId, userId), eq(orgMembers.orgId, orgId)));

  if (!record) return null;
  return record.role as "owner" | "member";
}

export async function requireOrgOwner(
  userId: string,
  orgId: string
): Promise<void> {
  const role = await getOrgRole(userId, orgId);
  if (role !== "owner") {
    throw new Error("Forbidden: not org owner");
  }
}

/**
 * Check that the current user is either:
 * 1. A system admin with canManageOrgs permission, OR
 * 2. The owner of the specific org identified by orgId
 *
 * Returns the authenticated user, or null if unauthorized.
 */
export async function requireOrgOwnerOrAdmin(orgId: string) {
  // Try system admin first
  const admin = await requirePermission("canManageOrgs");
  if (admin) return { user: admin, isAdmin: true as const };

  // Try org owner
  const user = await getUser();
  if (!user) return null;

  const role = await getOrgRole(user.id, orgId);
  if (role !== "owner") return null;

  return { user, isAdmin: false as const };
}
