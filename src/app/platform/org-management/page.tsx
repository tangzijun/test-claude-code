import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth-server";
import { getAdminPermissions } from "@/lib/admin-auth";
import { OrgManager } from "@/components/org-management/org-manager";

export const dynamic = "force-dynamic";

export default async function PlatformOrgManagementPage() {
  const user = await getUser();
  if (!user) redirect("/auth/login?redirect=/platform/org-management");

  const permissions = await getAdminPermissions(user.id);
  if (!permissions.isSuperAdmin && !permissions.canManageOrgs) {
    redirect("/platform");
  }

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">企业</h1>
          <p className="text-muted-foreground">
            管理企业，用户需要绑定有效的企业邀请码才能使用系统。
          </p>
        </div>
        <OrgManager />
      </div>
    </div>
  );
}

