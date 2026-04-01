import { Header } from "@/components/layout/header";
import { Sidebar } from "@/components/layout/sidebar";
import { getUser } from "@/lib/auth-server";
import { getAdminPermissions, type AdminPermissions } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { orgMembers, orgs } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export default async function ConsoleLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getUser();
  let permissions: AdminPermissions | null = null;
  let memberships: Array<{
    id: string;
    name: string;
    role: "owner" | "admin" | "agent_admin" | "member";
  }> = [];
  if (user) {
    permissions = await getAdminPermissions(user.id);
    memberships = await db
      .select({
        id: orgs.id,
        name: orgs.name,
        role: orgMembers.role,
      })
      .from(orgMembers)
      .innerJoin(orgs, eq(orgMembers.orgId, orgs.id))
      .where(eq(orgMembers.userId, user.id));
  }

  return (
    <div className="flex h-dvh flex-col">
      <Header user={user} memberships={memberships} permissions={permissions} />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar permissions={permissions} memberships={memberships} />
        <main className="flex-1 overflow-y-auto bg-gray-50/30 p-6">{children}</main>
      </div>
    </div>
  );
}
