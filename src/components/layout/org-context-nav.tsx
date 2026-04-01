"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { getOrgNavigationItems } from "@/lib/org-navigation";

export function OrgContextNav({ orgId }: { orgId: string }) {
  const pathname = usePathname();
  const items = getOrgNavigationItems(orgId, pathname);

  return (
    <div className="border-b bg-background/95 backdrop-blur-sm">
      <div className="flex h-12 items-center gap-2 px-4 md:px-6">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "rounded-md px-3 py-2 text-sm font-medium transition-colors",
              item.isActive
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            {item.label}
          </Link>
        ))}
      </div>
    </div>
  );
}
