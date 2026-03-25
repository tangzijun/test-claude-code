"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function BindInvitePage() {
  return (
    <Suspense>
      <BindInviteForm />
    </Suspense>
  );
}

function BindInviteForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const codeFromUrl = searchParams.get("code");
  const [code, setCode] = useState(codeFromUrl ?? "");
  const [loading, setLoading] = useState(!!codeFromUrl);
  const [error, setError] = useState("");
  const autoBindAttempted = useRef(false);

  const handleSubmit = async () => {
    const trimmed = code.trim();
    if (!trimmed) return;
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/orgs/bind", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "绑定失败");
      } else {
        router.push("/chat");
        router.refresh();
      }
    } catch {
      setError("绑定失败，请稍后重试");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!codeFromUrl || autoBindAttempted.current) return;
    autoBindAttempted.current = true;
    handleSubmit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-md bg-blue-600">
            <svg className="h-5 w-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <CardTitle className="text-2xl">绑定邀请码</CardTitle>
          <CardDescription>
            请输入邀请码以获取使用权限
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <div className="flex flex-col gap-3">
            <Input
              type="text"
              placeholder="请输入邀请码"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              disabled={loading}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSubmit();
              }}
              className="text-center font-mono tracking-widest"
            />
            <Button
              onClick={handleSubmit}
              disabled={loading || !code.trim()}
              className="w-full"
            >
              {loading ? "绑定中..." : "绑定邀请码"}
            </Button>
          </div>

          {error && (
            <p className="text-sm text-red-500 text-center">{error}</p>
          )}

          <Button
            variant="ghost"
            className="w-full text-muted-foreground"
            onClick={async () => {
              await authClient.signOut();
              router.push("/auth/login");
              router.refresh();
            }}
          >
            退出登录
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
