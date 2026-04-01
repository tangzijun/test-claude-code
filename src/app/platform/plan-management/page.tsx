import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth-server";
import { getAdminPermissions } from "@/lib/admin-auth";
import { PlanManager } from "@/components/plan-management/plan-manager";

export const dynamic = "force-dynamic";

export default async function PlatformPlanManagementPage() {
  const user = await getUser();
  if (!user) redirect("/auth/login?redirect=/platform/plan-management");

  const permissions = await getAdminPermissions(user.id);
  if (!permissions.isSuperAdmin && !permissions.canManagePlans) {
    redirect("/platform");
  }

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">套餐管理</h1>
          <p className="text-muted-foreground">管理企业订阅套餐的定价和额度配置</p>
        </div>
        <PlanManager />
      </div>
    </div>
  );
}

