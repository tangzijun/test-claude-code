"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useCreateTeam } from "@/hooks/use-teams";

export default function NewOrgPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const createMutation = useCreateTeam();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    createMutation.mutate(
      { name: name.trim(), description: description.trim() || undefined },
      {
        onSuccess: (data) => {
          toast.success("团队创建成功");
          router.push(`/console/teams/${data.id}`);
        },
        onError: () => toast.error("创建团队失败"),
      }
    );
  };

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <Link
        href="/console/teams"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path d="M15 19l-7-7 7-7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        返回
      </Link>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">创建团队</h1>
          <p className="text-muted-foreground">
            创建一个新团队并邀请成员加入
          </p>
        </div>
        <Button
          type="submit"
          form="new-org-form"
          disabled={createMutation.isPending || !name.trim()}
        >
          {createMutation.isPending ? "创建中..." : "创建团队"}
        </Button>
      </div>

      <form id="new-org-form" onSubmit={handleSubmit} className="space-y-6">
        <div className="space-y-2">
          <Label htmlFor="name">团队名称</Label>
          <Input
            id="name"
            placeholder="输入团队名称"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="description">团队描述</Label>
          <Textarea
            id="description"
            placeholder="简要描述团队的用途（可选）"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
          />
        </div>
      </form>
    </div>
  );
}
