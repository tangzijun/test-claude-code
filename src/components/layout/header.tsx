"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AuthButton } from "@/components/auth/auth-button";
import { Button } from "@/components/ui/button";
import type { AdminPermissions } from "@/lib/admin-auth";
import { hasPlatformAccess } from "@/lib/platform-navigation";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type HeaderUser = {
  id: string;
  email?: string | null;
  name?: string | null;
  image?: string | null;
  phoneNumber?: string | null;
};

type HeaderOrgMembership = {
  id: string;
  name: string;
  role: string;
};

export function Header({
  user,
  memberships = [],
  permissions = null,
}: {
  user?: HeaderUser | null;
  memberships?: HeaderOrgMembership[];
  permissions?: AdminPermissions | null;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const pathOrgId = pathname.match(/^\/console\/([^/]+)/)?.[1];
  const currentOrgId = memberships.some((membership) => membership.id === pathOrgId)
    ? pathOrgId
    : undefined;
  const currentOrg = memberships.find((membership) => membership.id === currentOrgId);
  const consoleBaseHref = currentOrgId ? `/console/${currentOrgId}` : "/console";
  const currentSuffix = currentOrgId
    ? pathname.replace(`/console/${currentOrgId}`, "") || ""
    : "";

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background">
      <div className="flex h-14 items-center px-4 md:px-6">
        <div className="mr-6 flex items-center gap-2">
          <Link href="/" className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground">
            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" />
            </svg>
          </Link>
          <Link href={consoleBaseHref} className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-black">
              <svg className="h-4 w-4 text-primary-foreground" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </span>
            <div className="text-left">
              <div className="text-base font-semibold text-foreground">数字分身</div>
              <div className="text-xs text-muted-foreground">企业管理后台</div>
            </div>
          </Link>
        </div>
        <nav className="flex flex-1 items-center space-x-4">
          {currentOrg ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="group text-left">
                  <div className="flex items-center gap-1.5 text-base font-semibold text-foreground">
                    <span className="max-w-56 truncate">{currentOrg.name}</span>
                    <svg
                      className="h-4 w-4 text-muted-foreground transition-colors group-hover:text-foreground"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={2}
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d="m6 9 6 6 6-6" />
                    </svg>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    数字分身-Agent工作台
                  </div>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                {memberships.map((membership) => (
                  <DropdownMenuItem
                    key={membership.id}
                    onClick={() =>
                      router.push(`/console/${membership.id}${currentSuffix}`)
                    }
                  >
                    {membership.name}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
        </nav>
        <div className="flex items-center space-x-2">
          {user ? (
            <AuthButton
              user={user}
              consoleHref={consoleBaseHref}
              showConsoleEntry={currentOrg?.role !== "member"}
              showPlatformEntry={hasPlatformAccess(permissions)}
            />
          ) : (
            <Button asChild size="sm">
              <Link href="/auth/login">登录</Link>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
