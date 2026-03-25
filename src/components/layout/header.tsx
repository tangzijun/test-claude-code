import Link from "next/link";
import { getUser } from "@/lib/auth-server";
import { AuthButton } from "@/components/auth/auth-button";
import { Button } from "@/components/ui/button";

export async function Header() {
  const user = await getUser();

  return (
    <header className="sticky top-0 z-50 w-full border-b border-gray-100 bg-white">
      <div className="flex h-14 items-center px-4 md:px-6">
        <div className="mr-6 flex items-center space-x-2">
          <Link href="/" className="flex h-7 w-7 items-center justify-center rounded-md text-gray-400 hover:text-gray-600 transition-colors">
            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" />
            </svg>
          </Link>
          <Link href="/console" className="flex items-center space-x-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-600">
              <svg className="h-4 w-4 text-white" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </span>
            <span className="font-semibold text-lg text-gray-900">控制台</span>
          </Link>
        </div>
        <nav className="flex flex-1 items-center space-x-4">
        </nav>
        <div className="flex items-center space-x-2">
          {user ? (
            <AuthButton user={user} />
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
