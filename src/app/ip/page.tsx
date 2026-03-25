import { headers } from "next/headers";
import { isIpWhitelistEnabled, isIpAllowed } from "@/lib/ip-whitelist";

export const dynamic = "force-dynamic";

function getRequestIp(headersList: Headers): string {
  const forwarded = headersList.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  const realIp = headersList.get("x-real-ip");
  if (realIp) return realIp.trim();
  return "unknown";
}

export default async function IpPage() {
  const headersList = await headers();
  const ip = getRequestIp(headersList);
  const enabled = await isIpWhitelistEnabled();
  const allowed = enabled ? await isIpAllowed(ip) : true;

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-md rounded-xl border bg-card p-8 shadow-sm">
        <h1 className="text-xl font-semibold mb-6">IP 查询</h1>

        <div className="space-y-4">
          <div>
            <p className="text-sm text-muted-foreground">当前 IP 地址</p>
            <code className="mt-1 block rounded bg-muted px-3 py-2 text-sm font-mono">
              {ip}
            </code>
          </div>

          <div>
            <p className="text-sm text-muted-foreground">白名单状态</p>
            {!enabled ? (
              <p className="mt-1 text-sm text-muted-foreground">
                白名单未启用，所有 IP 均可访问
              </p>
            ) : allowed ? (
              <p className="mt-1 text-sm text-green-600">允许访问</p>
            ) : (
              <p className="mt-1 text-sm text-red-600">未在白名单中</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
