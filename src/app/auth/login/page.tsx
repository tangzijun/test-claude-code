"use client";

import { Suspense, useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getSafePostAuthRedirect } from "@/lib/home-route";

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams.get("redirect");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  const handleSendCode = async () => {
    if (!phone.trim() || countdown > 0) return;
    setError("");
    setLoading(true);
    try {
      const result = await authClient.phoneNumber.sendOtp({
        phoneNumber: phone.trim(),
      });
      if (result.error) {
        setError(result.error.message ?? "发送验证码失败");
      } else {
        setCodeSent(true);
        setCountdown(60);
      }
    } catch {
      setError("发送验证码失败，请稍后重试");
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async () => {
    if (!phone.trim() || !code.trim()) return;
    setError("");
    setLoading(true);
    try {
      const result = await authClient.phoneNumber.verify({
        phoneNumber: phone.trim(),
        code: code.trim(),
      });
      if (result.error) {
        setError(result.error.message ?? "验证码错误");
      } else {
        const session = await authClient.getSession();
        const safeRedirect = getSafePostAuthRedirect(redirect);
        if (session.data?.user?.name) {
          router.push(safeRedirect);
        } else {
          router.push(
            redirect
              ? `/auth/complete-profile?redirect=${encodeURIComponent(safeRedirect)}`
              : "/auth/complete-profile"
          );
        }
        router.refresh();
      }
    } catch {
      setError("登录失败，请稍后重试");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-gray-50">
      {/* Left panel - branding */}
      <div className="hidden w-[45%] flex-col justify-between bg-blue-600 p-10 text-white lg:flex">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-white/20">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
            </svg>
          </div>
          <span className="text-base font-semibold">数字分身</span>
        </div>
        <div>
          <h2 className="text-2xl font-bold leading-snug">
            为你的团队打造
            <br />
            专属 AI 工作助手
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-blue-100">
            创建专属 Agent、上传知识文档、管理团队成员。
            <br />
            统一管控，高效协作。
          </p>
        </div>
        <p className="text-xs text-blue-200">
          <a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">
            浙ICP备2022002577号
          </a>
        </p>
      </div>

      {/* Right panel - form */}
      <div className="flex flex-1 items-center justify-center px-6">
        <div className="w-full max-w-sm">
          {/* Mobile logo */}
          <div className="mb-8 flex items-center gap-2 lg:hidden">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-600">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
              </svg>
            </div>
            <span className="text-base font-semibold text-gray-900">数字分身</span>
          </div>

          <h1 className="text-xl font-bold text-gray-900">登录你的账号</h1>
          <p className="mt-1 text-sm text-gray-500">输入手机号，发送验证码即可登录或注册</p>

          <div className="mt-8 flex flex-col gap-4">
            {/* Phone */}
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-gray-700">手机号</label>
              <Input
                type="tel"
                placeholder="请输入手机号"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                disabled={loading}
                className="h-10 rounded-md border-gray-200 bg-white text-gray-900 placeholder:text-gray-400"
              />
            </div>

            {/* Code */}
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-gray-700">验证码</label>
              <div className="flex gap-2">
                <Input
                  type="text"
                  inputMode="numeric"
                  placeholder="6 位验证码"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  disabled={loading}
                  className="h-10 flex-1 rounded-md border-gray-200 bg-white text-gray-900 placeholder:text-gray-400"
                />
                <Button
                  variant="outline"
                  onClick={handleSendCode}
                  disabled={loading || countdown > 0 || !phone.trim()}
                  className="h-10 shrink-0 rounded-md border-gray-200 px-4 text-sm font-medium text-gray-600 hover:bg-gray-50 hover:text-gray-900 disabled:text-gray-300"
                >
                  {countdown > 0 ? `${countdown}s` : "发送验证码"}
                </Button>
              </div>
            </div>

            {/* Error */}
            {error && (
              <div className="flex items-center gap-2 rounded-md bg-red-50 px-3 py-2.5 text-sm text-red-600">
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
                {error}
              </div>
            )}

            {/* Submit */}
            <Button
              onClick={handleVerify}
              disabled={loading || !phone.trim() || !code.trim()}
              className="mt-1 h-10 w-full rounded-md bg-blue-600 text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? "登录中..." : "登录 / 注册"}
            </Button>
          </div>

          <p className="mt-6 text-center text-xs text-gray-400">
            登录即表示同意我们的服务条款和隐私政策
          </p>
        </div>
      </div>
    </div>
  );
}
