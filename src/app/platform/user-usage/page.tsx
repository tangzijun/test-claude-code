import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth-server";
import { getAdminPermissions } from "@/lib/admin-auth";
import { UserUsageDashboard } from "@/components/user-usage/user-usage-dashboard";

export const dynamic = "force-dynamic";

export default async function PlatformUserUsagePage() {
  const user = await getUser();
  if (!user) redirect("/auth/login?redirect=/platform/user-usage");

  const permissions = await getAdminPermissions(user.id);
  if (!permissions.isSuperAdmin && !permissions.canViewUserUsage) {
    redirect("/platform");
  }

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">用量统计</h1>
          <p className="text-muted-foreground">查看每个用户的 Token 用量和费用。</p>
        </div>
        <UserUsageDashboard />
      </div>
    </div>
  );
}

