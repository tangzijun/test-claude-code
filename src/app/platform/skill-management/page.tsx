import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth-server";
import { getAdminPermissions } from "@/lib/admin-auth";
import { SkillManager } from "@/components/skill-management/skill-manager";

export const dynamic = "force-dynamic";

export default async function PlatformSkillManagementPage() {
  const user = await getUser();
  if (!user) redirect("/auth/login?redirect=/platform/skill-management");

  const permissions = await getAdminPermissions(user.id);
  if (!permissions.isSuperAdmin && !permissions.canManageSkills) {
    redirect("/platform");
  }

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Agent</h1>
          <p className="text-muted-foreground">查看平台所有 Agent 及其归属信息。</p>
        </div>
        <SkillManager />
      </div>
    </div>
  );
}

