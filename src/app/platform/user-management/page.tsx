import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth-server";
import { getAdminPermissions } from "@/lib/admin-auth";
import { UserManager } from "@/components/user-management/user-manager";

export const dynamic = "force-dynamic";

export default async function PlatformUserManagementPage() {
  const user = await getUser();
  if (!user) redirect("/auth/login?redirect=/platform/user-management");

  const permissions = await getAdminPermissions(user.id);
  if (!permissions.isSuperAdmin && !permissions.canManageUsers) {
    redirect("/platform");
  }

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">用户</h1>
          <p className="text-muted-foreground">查看所有用户信息，管理用户状态。</p>
        </div>
        <UserManager isSuperAdmin={permissions.isSuperAdmin} />
      </div>
    </div>
  );
}

