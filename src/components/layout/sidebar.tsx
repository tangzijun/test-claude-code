"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import type { AdminPermissions } from "@/lib/admin-auth";
import { GatewayBalance } from "./gateway-balance";
import {
  getConsoleNavGroups,
  type ConsoleNavItem,
} from "@/lib/console-navigation";

type SidebarOrgMembership = {
  id: string;
  name: string;
  role: "owner" | "admin" | "agent_admin" | "member";
};

function NavLink({ item, isActive }: { item: ConsoleNavItem; isActive: boolean }) {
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
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d={item.icon}
        />
      </svg>
      {item.label}
    </Link>
  );
}

export function Sidebar({
  permissions,
  memberships = [],
}: {
  permissions?: AdminPermissions | null;
  memberships?: SidebarOrgMembership[];
}) {
  const pathname = usePathname();
  const pathOrgId = pathname.match(/^\/console\/([^/]+)/)?.[1];
  const currentOrgId = memberships.some((membership) => membership.id === pathOrgId)
    ? pathOrgId
    : undefined;
  const currentMembership = memberships.find(
    (membership) => membership.id === currentOrgId
  );
  const navGroups = getConsoleNavGroups(currentOrgId);

  const checkActive = (item: ConsoleNavItem) => {
    if (item.exact) return pathname === item.href;
    return pathname.startsWith(item.href);
  };

  const isVisible = (item: ConsoleNavItem) => {
    if (item.requireOrgManager) {
      return (
        currentMembership?.role === "owner" || currentMembership?.role === "admin"
      );
    }
    if (!item.requiredPermission) return true;
    if (!permissions) return false;
    if (permissions.isSuperAdmin) return true;
    return permissions[item.requiredPermission];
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
      {permissions?.isSuperAdmin && <GatewayBalance />}
    </aside>
  );
}
