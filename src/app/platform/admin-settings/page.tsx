import { redirect } from "next/navigation";
import { getSuperAdminUser } from "@/lib/admin-auth";
import { AdminManager } from "@/components/admin-settings/admin-manager";

export const dynamic = "force-dynamic";

export default async function PlatformAdminSettingsPage() {
  const admin = await getSuperAdminUser();

  if (!admin) {
    redirect("/platform");
  }

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">系统管理员</h1>
          <p className="text-muted-foreground">
            管理系统管理员及其权限。超级管理员通过环境变量配置，拥有所有权限。
          </p>
        </div>
        <AdminManager />
      </div>
    </div>
  );
}

