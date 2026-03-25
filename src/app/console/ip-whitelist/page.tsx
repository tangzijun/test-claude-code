import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth-server";
import { getAdminPermissions } from "@/lib/admin-auth";
import { IpWhitelistManager } from "@/components/ip-whitelist/ip-whitelist-manager";
import { headers } from "next/headers";

export const dynamic = "force-dynamic";

function getRequestIp(headersList: Headers): string {
  const forwarded = headersList.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  const realIp = headersList.get("x-real-ip");
  if (realIp) return realIp.trim();
  return "unknown";
}

export default async function IpWhitelistPage() {
  const user = await getUser();
  if (!user) redirect("/console");

  const permissions = await getAdminPermissions(user.id);
  if (!permissions.isSuperAdmin && !permissions.canManageIpWhitelist) {
    redirect("/console");
  }

  const headersList = await headers();
  const currentIp = getRequestIp(headersList);

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">系统访问权限</h1>
          <p className="text-muted-foreground">
            管理允许访问网站的IP地址。当前访问IP：
            <code className="rounded bg-muted px-1.5 py-0.5 text-sm font-mono">
              {currentIp}
            </code>
          </p>
        </div>
        <IpWhitelistManager currentIp={currentIp} />
      </div>
    </div>
  );
}
