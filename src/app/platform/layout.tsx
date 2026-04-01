import { redirect } from "next/navigation";
import { PlatformHeader } from "@/components/layout/platform-header";
import { PlatformSidebar } from "@/components/layout/platform-sidebar";
import { getUser } from "@/lib/auth-server";
import { getAdminPermissions } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { orgMembers, orgs } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { hasPlatformAccess } from "@/lib/platform-navigation";

export default async function PlatformLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getUser();
  if (!user) {
    redirect("/auth/login?redirect=/platform");
  }

  if (!user.name) {
    redirect("/auth/complete-profile?redirect=/platform");
  }

  const permissions = await getAdminPermissions(user.id);
  if (!hasPlatformAccess(permissions)) {
    redirect("/");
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

  return (
    <div className="flex h-dvh flex-col">
      <PlatformHeader user={user} memberships={memberships} />
      <div className="flex flex-1 overflow-hidden">
        <PlatformSidebar permissions={permissions} />
        <main className="flex-1 overflow-y-auto bg-gray-50/30 p-6">{children}</main>
      </div>
    </div>
  );
}

