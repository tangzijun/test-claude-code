"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

interface AuthUser {
  id: string;
  email?: string | null;
  name?: string | null;
  image?: string | null;
  phoneNumber?: string | null;
}

export function AuthButton({
  user,
  consoleHref = "/console",
  showConsoleEntry = true,
  platformHref = "/platform",
  showPlatformEntry = false,
}: {
  user: AuthUser;
  consoleHref?: string;
  showConsoleEntry?: boolean;
  platformHref?: string;
  showPlatformEntry?: boolean;
}) {
  const [mounted, setMounted] = useState(false);
  const router = useRouter();

  useEffect(() => setMounted(true), []);

  const handleSignOut = async () => {
    await authClient.signOut();
    router.push("/");
    router.refresh();
  };

  const name = user.name || user.email || "U";
  const initials = name
    .split(" ")
    .map((n: string) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  if (!mounted) {
    return (
      <Button variant="ghost" className="relative h-8 w-8 rounded-full">
        <Avatar className="h-8 w-8">
          <AvatarFallback>{initials}</AvatarFallback>
        </Avatar>
      </Button>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="relative h-8 w-8 rounded-full">
          <Avatar className="h-8 w-8">
            <AvatarImage src={user.image ?? undefined} alt={name} />
            <AvatarFallback>{initials}</AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <div className="px-2 py-1.5">
          {user.name && (
            <p className="text-sm font-medium">{user.name}</p>
          )}
          {user.phoneNumber && (
            <p className="text-xs text-muted-foreground">{user.phoneNumber}</p>
          )}
          {!user.phoneNumber && user.email && (
            <p className="text-xs text-muted-foreground">{user.email}</p>
          )}
        </div>
        {showConsoleEntry && (
          <DropdownMenuItem asChild>
            <Link href={consoleHref}>企业管理后台</Link>
          </DropdownMenuItem>
        )}
        {showPlatformEntry && (
          <DropdownMenuItem asChild>
            <Link href={platformHref}>平台管理</Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onClick={handleSignOut}>退出登录</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
