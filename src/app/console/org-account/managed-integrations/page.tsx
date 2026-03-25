import Link from "next/link";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";

import { ManagedIntegrationPanel } from "@/components/digital-employees/managed-integration-panel";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { orgMembers } from "@/lib/db/schema";

export const dynamic = "force-dynamic";

export default async function OrgManagedIntegrationsPage() {
  const user = await getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const [binding] = await db
    .select({ orgId: orgMembers.orgId, role: orgMembers.role })
    .from(orgMembers)
    .where(eq(orgMembers.userId, user.id));

  if (binding?.role !== "owner" && binding?.role !== "admin") {
    redirect("/console");
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">托管集成</h1>
          <p className="text-muted-foreground">
            先在企业范围完成托管集成的服务级配置与授权，再到数字员工详情页开放具体工具。
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            这里管理的是 MCP 服务本身的安装状态、企业密钥和授权结果，不直接启用单个工具。
          </p>
        </div>
        <Link
          href="/console/org-account"
          className="rounded-lg border px-4 py-2 text-sm font-medium"
        >
          返回企业账户
        </Link>
      </div>

      <ManagedIntegrationPanel
        orgId={binding.orgId}
        returnTo="/console/org-account/managed-integrations"
      />
    </div>
  );
}
