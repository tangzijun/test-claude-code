import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { orgMembers } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { OrgAccountDashboard } from "@/components/org-account/org-account-dashboard";

export const dynamic = "force-dynamic";

export default async function OrgAccountPage() {
  const user = await getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const [binding] = await db
    .select({ orgId: orgMembers.orgId, role: orgMembers.role })
    .from(orgMembers)
    .where(eq(orgMembers.userId, user.id));

  // Only org owners/admins can access this page
  if (binding?.role !== "owner" && binding?.role !== "admin") {
    redirect("/console");
  }

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">企业账户</h1>
          <p className="text-muted-foreground">
            查看企业套餐、余额和交易记录
          </p>
        </div>
        {binding ? (
          <OrgAccountDashboard orgId={binding.orgId} />
        ) : (
          <p className="text-muted-foreground">未绑定企业</p>
        )}
      </div>
    </div>
  );
}
