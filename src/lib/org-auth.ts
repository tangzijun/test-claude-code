import { getUser } from "@/lib/auth-server";
import { requirePermission } from "@/lib/admin-auth";
import {
  getOrgMembership,
  hasOrgManagePermission,
  type OrgRole,
} from "@/lib/org-member";

export async function getOrgRole(
  userId: string,
  orgId: string
): Promise<OrgRole | null> {
  const membership = await getOrgMembership(userId, orgId);
  return membership?.role ?? null;
}

export async function requireOrgRole(
  userId: string,
  orgId: string,
  roles: OrgRole[]
): Promise<void> {
  const role = await getOrgRole(userId, orgId);

  if (!role || !roles.includes(role)) {
    throw new Error("Forbidden");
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
  if (!hasOrgManagePermission(role)) return null;

  return { user, isAdmin: false as const };
}
