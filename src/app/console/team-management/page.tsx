import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth-server";
import { getAdminPermissions } from "@/lib/admin-auth";
import { TeamManager } from "@/components/team-management/team-manager";

export const dynamic = "force-dynamic";

export default async function OrgManagementPage() {
  const user = await getUser();
  if (!user) redirect("/console");

  const permissions = await getAdminPermissions(user.id);
  if (!permissions.isSuperAdmin && !permissions.canManageTeams) {
    redirect("/console");
  }

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">团队</h1>
          <p className="text-muted-foreground">
            查看所有团队信息，管理团队成员。
          </p>
        </div>
        <TeamManager />
      </div>
    </div>
  );
}
