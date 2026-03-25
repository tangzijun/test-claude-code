import { redirect } from "next/navigation";
import Link from "next/link";
import { getUser } from "@/lib/auth-server";
import { getAdminPermissions } from "@/lib/admin-auth";
import { OrgManager } from "@/components/org-management/org-manager";

export const dynamic = "force-dynamic";

export default async function InviteCodesPage() {
  const user = await getUser();
  if (!user) redirect("/console");

  const permissions = await getAdminPermissions(user.id);
  if (!permissions.isSuperAdmin && !permissions.canManageOrgs) {
    redirect("/console");
  }

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
          <h1 className="text-2xl font-bold">企业</h1>
          <p className="text-muted-foreground">
            管理企业，用户需要绑定有效的企业邀请码才能使用系统。
          </p>
          </div>
          {permissions.isSuperAdmin ? (
            <Link
              href="/console/org-management/managed-integrations"
              className="rounded-lg border px-4 py-2 text-sm font-medium"
            >
              MCP服务目录
            </Link>
          ) : null}
        </div>
        <OrgManager />
      </div>
    </div>
  );
}
