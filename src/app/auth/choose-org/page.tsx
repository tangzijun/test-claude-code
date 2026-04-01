"use client";

import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function ChooseOrgPage() {
  const router = useRouter();

  const handleSignOut = async () => {
    await authClient.signOut();
    router.push("/auth/login");
    router.refresh();
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50">
      <Card className="w-full max-w-lg">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-md bg-blue-600">
            <svg
              className="h-5 w-5 text-white"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
              />
            </svg>
          </div>
          <CardTitle className="text-2xl">欢迎加入数字分身</CardTitle>
          <CardDescription>请选择如何开始使用</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-4">
            <button
              onClick={() => router.push("/auth/bind-invite")}
              className="flex flex-col items-start gap-3 rounded-lg border p-5 text-left transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-md bg-blue-100 text-blue-600">
                <svg
                  className="h-5 w-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
                  />
                </svg>
              </div>
              <div>
                <div className="font-medium">加入已有企业</div>
                <div className="text-sm text-muted-foreground">
                  我有邀请码，加入同事所在的企业
                </div>
              </div>
            </button>

            <button
              onClick={() => router.push("/auth/register-org")}
              className="flex flex-col items-start gap-3 rounded-lg border p-5 text-left transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-md bg-orange-100 text-orange-600">
                <svg
                  className="h-5 w-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 4v16m8-8H4"
                  />
                </svg>
              </div>
              <div>
                <div className="font-medium">创建新企业</div>
                <div className="text-sm text-muted-foreground">
                  注册我的企业，邀请团队成员加入
                </div>
              </div>
            </button>
          </div>

          <div className="text-center">
            <Button variant="link" className="text-muted-foreground" onClick={handleSignOut}>
              退出登录
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
