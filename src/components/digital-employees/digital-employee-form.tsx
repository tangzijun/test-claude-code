"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type DigitalEmployeeFormProps = {
  mode: "create";
};

export function DigitalEmployeeForm({ mode }: DigitalEmployeeFormProps) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/digital-employees", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.id) {
        throw new Error(data?.error || "创建数字员工失败");
      }

      router.push(`/console/digital-employees/${data.id}`);
      router.refresh();
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : "创建失败，请稍后重试"
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 rounded-xl border bg-white p-6">
      <div className="space-y-1.5">
        <label className="text-sm font-medium">数字员工名称</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="例如：销售洞察助理"
          className="w-full rounded-lg border px-3 py-2 text-sm"
        />
      </div>

      <div className="rounded-xl border bg-blue-50/60 p-4 text-sm text-muted-foreground">
        {mode === "create"
          ? "首版会为数字员工自动生成一份默认 Persona，后续管理员可继续通过对话塑造身份、职责和长期任务。"
          : ""}
      </div>

      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={submitting || !name.trim()}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? "创建中..." : "创建数字员工"}
        </button>
        <button
          type="button"
          onClick={() => router.back()}
          className="rounded-lg border px-4 py-2 text-sm font-medium"
        >
          取消
        </button>
      </div>
    </form>
  );
}
