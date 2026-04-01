import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { orgMembers } from "@/lib/db/schema";

export type OrgRole = "owner" | "admin" | "agent_admin" | "member";

export type OrgMembership = {
  orgId: string;
  role: OrgRole;
};

export async function getOrgMembership(
  userId: string,
  orgId: string
): Promise<OrgMembership | null> {
  const [membership] = await db
    .select({
      orgId: orgMembers.orgId,
      role: orgMembers.role,
    })
    .from(orgMembers)
    .where(and(eq(orgMembers.userId, userId), eq(orgMembers.orgId, orgId)))
    .limit(1);

  if (!membership) return null;

  return {
    orgId: membership.orgId,
    role: membership.role as OrgRole,
  };
}

export async function listOrgMemberships(
  userId: string
): Promise<OrgMembership[]> {
  const memberships = await db
    .select({
      orgId: orgMembers.orgId,
      role: orgMembers.role,
    })
    .from(orgMembers)
    .where(eq(orgMembers.userId, userId))
    .orderBy(orgMembers.boundAt);

  return memberships.map((membership) => ({
    orgId: membership.orgId,
    role: membership.role as OrgRole,
  }));
}

export async function requireOrgMember(
  userId: string,
  orgId: string
): Promise<OrgMembership> {
  const membership = await getOrgMembership(userId, orgId);

  if (!membership) {
    throw new Error("Forbidden");
  }

  return membership;
}

export function hasAgentManagePermission(role: OrgRole | null | undefined) {
  return role === "owner" || role === "admin" || role === "agent_admin";
}

export function hasOrgManagePermission(role: OrgRole | null | undefined) {
  return role === "owner" || role === "admin";
}
