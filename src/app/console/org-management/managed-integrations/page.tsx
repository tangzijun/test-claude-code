import { redirect } from "next/navigation";

import { ManagedIntegrationCatalogManager } from "@/components/managed-integrations/catalog-manager";
import { getSuperAdminUser } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export default async function ManagedIntegrationCatalogPage() {
  const admin = await getSuperAdminUser();
  if (!admin) {
    redirect("/console");
  }

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">MCP 服务目录</h1>
          <p className="text-muted-foreground">
            仅超管可维护平台级托管 MCP 服务。企业页和数字员工页会直接消费这里的目录。
          </p>
        </div>
        <ManagedIntegrationCatalogManager />
      </div>
    </div>
  );
}
