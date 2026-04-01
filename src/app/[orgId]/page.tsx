import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { getUser } from "@/lib/auth-server";
import { LoggedInHome } from "@/components/home/logged-in-home";
import { getAdminPermissions } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { orgMembers, orgs } from "@/lib/db/schema";

export const dynamic = "force-dynamic";

export default async function OrgHomePage({
  params,
}: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await params;
  const user = await getUser();

  if (!user) {
    redirect(`/auth/login?redirect=/${encodeURIComponent(orgId)}`);
  }

  if (!user.name) {
    redirect(`/auth/complete-profile?redirect=/${encodeURIComponent(orgId)}`);
  }

  const memberships = await db
    .select({
      id: orgs.id,
      name: orgs.name,
      role: orgMembers.role,
    })
    .from(orgMembers)
    .innerJoin(orgs, eq(orgMembers.orgId, orgs.id))
    .where(eq(orgMembers.userId, user.id));

  if (memberships.length === 0) {
    redirect("/auth/choose-org");
  }

  const currentOrg = memberships.find((membership) => membership.id === orgId);
  if (!currentOrg) {
    redirect(`/${memberships[0].id}`);
  }

  const permissions = await getAdminPermissions(user.id);

  return (
    <LoggedInHome
      user={{
        id: user.id,
        name: user.name,
        image: user.image,
        email: user.email,
        phoneNumber: user.phoneNumber,
      }}
      orgs={memberships}
      currentOrgId={orgId}
      platformPermissions={permissions}
    />
  );
}
