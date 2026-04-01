import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth-server";
import { getAdminPermissions } from "@/lib/admin-auth";
import { UsageStatsDashboard } from "@/components/usage-stats/usage-stats-dashboard";

export const dynamic = "force-dynamic";

export default async function PlatformUsageStatsPage() {
  const user = await getUser();
  if (!user) redirect("/auth/login?redirect=/platform/usage-stats");

  const permissions = await getAdminPermissions(user.id);
  if (!permissions.isSuperAdmin && !permissions.canViewUsageStats) {
    redirect("/platform");
  }

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">统计</h1>
          <p className="text-muted-foreground">
            查看平台每日使用数据，了解用户活跃度和平台使用情况。
          </p>
        </div>
        <UsageStatsDashboard />
      </div>
    </div>
  );
}

