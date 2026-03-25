"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { INDUSTRIES, ORG_SCALES } from "@/lib/constants/industries";

const SCALE_LABELS: Record<string, string> = {
  "1-10": "1-10人",
  "11-50": "11-50人",
  "51-200": "51-200人",
  "200+": "200+",
};

export default function RegisterOrgPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [industry, setIndustry] = useState("");
  const [scale, setScale] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const canSubmit = name.trim() && industry && scale && !loading;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/orgs/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          industry,
          scale,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "创建失败");
        return;
      }
      router.push("/chat");
      router.refresh();
    } catch {
      setError("创建失败，请稍后重试");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen">
      {/* Left branding panel */}
      <div className="hidden w-[45%] flex-col justify-center bg-gradient-to-br from-slate-900 to-slate-800 p-12 lg:flex">
        <div className="mx-auto max-w-md">
          <div className="mb-6 flex h-10 w-10 items-center justify-center rounded-md bg-blue-600">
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
          <h2 className="mb-3 text-2xl font-bold text-white">创建你的企业</h2>
          <p className="mb-8 text-slate-400 leading-relaxed">
            填写基本信息即可完成注册。创建后你将成为企业管理员，可以邀请成员加入。
          </p>
          <div className="rounded-lg bg-white/5 p-4">
            <p className="text-sm text-slate-400 leading-relaxed">
              ⚠️ 创建后需联系管理员分配套餐才能使用 AI 对话功能
            </p>
          </div>
        </div>
      </div>

      {/* Right form panel */}
      <div className="flex flex-1 items-center justify-center p-8">
        <div className="w-full max-w-sm">
          {/* Mobile header */}
          <div className="mb-8 lg:hidden">
            <h2 className="text-2xl font-bold">创建新企业</h2>
            <p className="text-muted-foreground">填写企业基本信息</p>
          </div>

          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium">
                企业名称 <span className="text-red-500">*</span>
              </label>
              <Input
                placeholder="例如：杭州XX科技有限公司"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={loading}
              />
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium">
                所属行业 <span className="text-red-500">*</span>
              </label>
              <Select value={industry} onValueChange={setIndustry} disabled={loading}>
                <SelectTrigger>
                  <SelectValue placeholder="请选择行业" />
                </SelectTrigger>
                <SelectContent>
                  {INDUSTRIES.map((item) => (
                    <SelectItem key={item} value={item}>
                      {item}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium">
                企业规模 <span className="text-red-500">*</span>
              </label>
              <div className="flex flex-wrap gap-2">
                {ORG_SCALES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setScale(s)}
                    disabled={loading}
                    className={`rounded-full border px-4 py-1.5 text-sm transition-colors ${
                      scale === s
                        ? "border-blue-600 bg-blue-50 text-blue-600"
                        : "border-border hover:bg-accent"
                    }`}
                  >
                    {SCALE_LABELS[s]}
                  </button>
                ))}
              </div>
            </div>

            <Button
              onClick={handleSubmit}
              disabled={!canSubmit}
              className="mt-2 w-full"
            >
              {loading ? "创建中..." : "创建企业"}
            </Button>

            {error && (
              <p className="text-sm text-red-500 text-center">{error}</p>
            )}

            <div className="text-center">
              <button
                onClick={() => router.push("/auth/choose-org")}
                className="text-sm text-muted-foreground hover:underline"
              >
                ← 返回选择
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
