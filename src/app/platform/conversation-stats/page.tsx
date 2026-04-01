import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth-server";
import { getAdminPermissions } from "@/lib/admin-auth";
import { ConversationStatsDashboard } from "@/components/conversation-stats/conversation-stats-dashboard";

export const dynamic = "force-dynamic";

export default async function PlatformConversationStatsPage() {
  const user = await getUser();
  if (!user) redirect("/auth/login?redirect=/platform/conversation-stats");

  const permissions = await getAdminPermissions(user.id);
  if (!permissions.isSuperAdmin && !permissions.canViewConversationStats) {
    redirect("/platform");
  }

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">对话统计</h1>
          <p className="text-muted-foreground">查看每次对话的输入和输出文字总数。</p>
        </div>
        <ConversationStatsDashboard />
      </div>
    </div>
  );
}

