import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth-server";
import { getAdminPermissions } from "@/lib/admin-auth";
import { AiUsageLogsDashboard } from "@/components/ai-usage-logs/ai-usage-logs-dashboard";

export const dynamic = "force-dynamic";

export default async function AiUsageLogsPage() {
  const user = await getUser();
  if (!user) redirect("/console");

  const permissions = await getAdminPermissions(user.id);
  if (!permissions.isSuperAdmin && !permissions.canViewAiUsageLogs) {
    redirect("/console");
  }

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">用量记录</h1>
          <p className="text-muted-foreground">
            查看所有 AI Gateway 调用的详细记录，包括每次调用的 Token 消耗和费用。
          </p>
        </div>
        <AiUsageLogsDashboard />
      </div>
    </div>
  );
}
