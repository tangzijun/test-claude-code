import { getOrgMembership, listOrgMemberships } from "@/lib/org-member";

export async function hasValidOrgBinding(userId: string): Promise<boolean> {
  const bindings = await listOrgMemberships(userId);

  return bindings.length > 0;
}

export async function hasOrgMembership(
  userId: string,
  orgId: string
): Promise<boolean> {
  const membership = await getOrgMembership(userId, orgId);
  return Boolean(membership);
}
