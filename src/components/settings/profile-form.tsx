"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { toast } from "sonner";

interface ProfileFormProps {
  initialData: {
    name: string;
    phone: string;
    email: string;
  };
}

export function ProfileForm({ initialData }: ProfileFormProps) {
  const [name, setName] = useState(initialData.name);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    setSaving(true);
    try {
      const result = await authClient.updateUser({ name: trimmed });
      if (result.error) {
        toast.error(result.error.message ?? "保存失败");
      } else {
        toast.success("个人信息已更新");
      }
    } catch {
      toast.error("保存失败，请稍后重试");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>基本信息</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="name">名称</Label>
            <Input
              id="name"
              type="text"
              placeholder="请输入名称"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={saving}
            />
          </div>

          {initialData.phone && (
            <div className="space-y-2">
              <Label>手机号</Label>
              <Input value={initialData.phone} disabled />
            </div>
          )}

          {initialData.email && !initialData.email.endsWith("@phone.local") && (
            <div className="space-y-2">
              <Label>邮箱</Label>
              <Input value={initialData.email} disabled />
            </div>
          )}

          <div className="flex gap-3">
            <Button type="submit" disabled={saving || !name.trim()}>
              {saving ? "保存中..." : "保存"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
