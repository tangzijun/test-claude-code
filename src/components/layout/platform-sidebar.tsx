"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { AdminPermissions } from "@/lib/admin-auth";
import { GatewayBalance } from "@/components/layout/gateway-balance";
import { cn } from "@/lib/utils";
import {
  getPlatformNavGroups,
  type PlatformNavItem,
} from "@/lib/platform-navigation";

function NavLink({ item, isActive }: { item: PlatformNavItem; isActive: boolean }) {
  return (
    <Link
      href={item.href}
      className={cn(
        "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground",
        isActive ? "bg-accent text-primary" : "text-muted-foreground"
      )}
    >
      <svg
        className="h-4 w-4"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        viewBox="0 0 24 24"
      >
        <path strokeLinecap="round" strokeLinejoin="round" d={item.icon} />
      </svg>
      {item.label}
    </Link>
  );
}

export function PlatformSidebar({
  permissions,
}: {
  permissions: AdminPermissions;
}) {
  const pathname = usePathname();
  const navGroups = getPlatformNavGroups();

  const isVisible = (item: PlatformNavItem) => {
    if (!item.requiredPermission) return true;
    if (permissions.isSuperAdmin) return true;
    return permissions[item.requiredPermission];
  };

  const checkActive = (item: PlatformNavItem) => {
    if (item.exact) return pathname === item.href;
    return pathname.startsWith(item.href);
  };

  return (
    <aside className="hidden h-full w-64 shrink-0 overflow-y-auto border-r bg-muted/20 md:flex md:flex-col">
      <nav className="flex flex-1 flex-col gap-1 p-4">
        {navGroups.map((group, groupIndex) => {
          const visibleItems = group.items.filter(isVisible);
          if (visibleItems.length === 0) return null;

          return (
            <div key={groupIndex} className={cn(group.label && "mt-4")}>
              {group.label && (
                <p className="mb-1 px-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  {group.label}
                </p>
              )}
              <div className="flex flex-col gap-1">
                {visibleItems.map((item) => (
                  <NavLink
                    key={item.href}
                    item={item}
                    isActive={checkActive(item)}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </nav>
      {permissions.isSuperAdmin && <GatewayBalance />}
    </aside>
  );
}

