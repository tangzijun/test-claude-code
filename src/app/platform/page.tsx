import Link from "next/link";
import { getUser } from "@/lib/auth-server";
import { getAdminPermissions } from "@/lib/admin-auth";
import {
  getPlatformNavGroups,
  hasPlatformAccess,
} from "@/lib/platform-navigation";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function PlatformPage() {
  const user = await getUser();
  if (!user) redirect("/auth/login?redirect=/platform");

  const permissions = await getAdminPermissions(user.id);
  if (!hasPlatformAccess(permissions)) {
    redirect("/");
  }

  const links = getPlatformNavGroups()
    .flatMap((group) => group.items)
    .filter((item) => {
      if (item.href === "/platform") return false;
      if (!item.requiredPermission) return true;
      if (permissions.isSuperAdmin) return true;
      return permissions[item.requiredPermission];
    });

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold">平台管理</h1>
        <p className="text-muted-foreground">
          平台级能力已经从企业控制台拆出，所有平台管理功能统一收口在这里。
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {links.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="rounded-2xl border bg-white p-5 transition-colors hover:border-gray-300 hover:bg-gray-50"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gray-100 text-gray-700">
                <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d={item.icon} />
                </svg>
              </span>
              <div>
                <div className="text-sm font-semibold text-gray-900">{item.label}</div>
                <div className="text-xs text-gray-400">{item.href}</div>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
