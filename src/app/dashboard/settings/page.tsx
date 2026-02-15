"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

export default function SettingsPage() {
  const [companyName, setCompanyName] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/profile")
      .then((res) => res.json())
      .then((data) => {
        if (data?.companyName) setCompanyName(data.companyName);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyName }),
      });
      if (!res.ok) throw new Error("保存失败");
      toast.success("设置已保存");
    } catch {
      toast.error("保存失败，请重试");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">设置</h1>
        <p className="text-muted-foreground">管理你的账户偏好</p>
      </div>

      <div className="max-w-md rounded-lg border p-6 space-y-4">
        <h2 className="text-base font-semibold">企业信息</h2>

        <div className="space-y-2">
          <Label htmlFor="company-name">企业名称</Label>
          <Input
            id="company-name"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            placeholder="输入你的企业名称"
            disabled={loading}
          />
          <p className="text-xs text-muted-foreground">
            将显示在聊天页面的欢迎语中
          </p>
        </div>

        <Button onClick={handleSave} disabled={saving || loading}>
          {saving ? "保存中..." : "保存"}
        </Button>
      </div>
    </div>
  );
}
