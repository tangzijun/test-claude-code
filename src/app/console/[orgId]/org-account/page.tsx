import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { orgMembers } from "@/lib/db/schema";
import { OrgAccountDashboard } from "@/components/org-account/org-account-dashboard";
import { requireOrgMember } from "@/lib/org-member";

export const dynamic = "force-dynamic";

export default async function ConsoleOrgAccountPage({
  params,
}: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await params;
  const user = await getUser();

  if (!user) {
    redirect("/auth/login");
  }

  await requireOrgMember(user.id, orgId);

  const [binding] = await db
    .select({ role: orgMembers.role })
    .from(orgMembers)
    .where(and(eq(orgMembers.userId, user.id), eq(orgMembers.orgId, orgId)));

  if (binding?.role !== "owner" && binding?.role !== "admin") {
    redirect(`/console/${orgId}`);
  }

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">企业账户</h1>
          <p className="text-muted-foreground">
            查看当前企业套餐、余额和交易记录
          </p>
        </div>
        <OrgAccountDashboard orgId={orgId} />
      </div>
    </div>
  );
}
