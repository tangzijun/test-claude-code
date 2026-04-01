"use client";

import Link from "next/link";
import { AuthButton } from "@/components/auth/auth-button";
import { Button } from "@/components/ui/button";

type PlatformHeaderUser = {
  id: string;
  email?: string | null;
  name?: string | null;
  image?: string | null;
  phoneNumber?: string | null;
};

type PlatformHeaderOrgMembership = {
  id: string;
  name: string;
  role: string;
};

export function PlatformHeader({
  user,
  memberships = [],
}: {
  user?: PlatformHeaderUser | null;
  memberships?: PlatformHeaderOrgMembership[];
}) {
  const consoleHref = memberships[0] ? `/console/${memberships[0].id}` : "/console";

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background">
      <div className="flex h-14 items-center px-4 md:px-6">
        <div className="mr-6 flex items-center gap-2">
          <Link
            href="/"
            className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" />
            </svg>
          </Link>
          <Link href="/platform" className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-black">
              <svg className="h-4 w-4 text-primary-foreground" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </span>
            <div className="text-left">
              <div className="text-base font-semibold text-foreground">平台管理</div>
              <div className="text-xs text-muted-foreground">数字分身-平台后台</div>
            </div>
          </Link>
        </div>
        <div className="flex flex-1" />
        <div className="flex items-center space-x-2">
          {user ? (
            <AuthButton
              user={user}
              consoleHref={consoleHref}
              showConsoleEntry
              showPlatformEntry={false}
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

