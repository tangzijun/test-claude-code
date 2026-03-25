import { Header } from "@/components/layout/header";
import { Sidebar } from "@/components/layout/sidebar";
import { getUser } from "@/lib/auth-server";
import { getAdminPermissions, type AdminPermissions } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { orgMembers } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export default async function ConsoleLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getUser();
  let permissions: AdminPermissions | null = null;
  let orgRole: "owner" | "admin" | "member" | null = null;
  if (user) {
    permissions = await getAdminPermissions(user.id);
    const [binding] = await db
      .select({ role: orgMembers.role })
      .from(orgMembers)
      .where(eq(orgMembers.userId, user.id));
    if (binding) {
      orgRole = binding.role as "owner" | "admin" | "member";
    }
  }

  return (
    <div className="flex h-dvh flex-col">
      <Header />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar permissions={permissions} orgRole={orgRole} />
        <main className="flex-1 overflow-y-auto bg-gray-50/30 p-6">{children}</main>
      </div>
    </div>
  );
}
