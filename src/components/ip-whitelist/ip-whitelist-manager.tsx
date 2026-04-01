"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

interface IpRecord {
  id: string;
  ip: string;
  description: string | null;
  createdBy: string | null;
  createdAt: string;
}

export function IpWhitelistManager({ currentIp }: { currentIp: string }) {
  const [list, setList] = useState<IpRecord[]>([]);
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);
  const [ip, setIp] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchList = async () => {
    const res = await fetch("/api/ip-whitelist");
    if (res.ok) {
      const data = await res.json();
      setList(data.list);
      setEnabled(data.enabled);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchList();
  }, []);

  const handleToggle = async (checked: boolean) => {
    setToggling(true);
    const res = await fetch("/api/ip-whitelist", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: checked }),
    });
    if (res.ok) {
      setEnabled(checked);
    }
    setToggling(false);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ip.trim()) return;
    setSubmitting(true);
    const res = await fetch("/api/ip-whitelist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ip: ip.trim(), description: description.trim() || undefined }),
    });
    if (res.ok) {
      setIp("");
      setDescription("");
      await fetchList();
    }
    setSubmitting(false);
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    const res = await fetch(`/api/ip-whitelist/${id}`, { method: "DELETE" });
    if (res.ok) {
      await fetchList();
    }
    setDeletingId(null);
  };

  const handleAddCurrentIp = () => {
    if (currentIp && currentIp !== "unknown") {
      setIp(currentIp);
    }
  };

  if (loading) {
    return <p className="text-muted-foreground text-sm">加载中...</p>;
  }

  return (
    <div className="space-y-6">
      {/* Enable toggle */}
      <div className="flex items-center justify-between rounded-lg border p-4">
        <div className="space-y-0.5">
          <div className="text-sm font-medium">启用IP白名单</div>
          <div className="text-sm text-muted-foreground">
            {enabled ? "已启用，仅白名单内的IP可登录和使用" : "已关闭，所有用户均可访问"}
          </div>
        </div>
        <Switch
          checked={enabled}
          onCheckedChange={handleToggle}
          disabled={toggling}
        />
      </div>

      {/* Add form */}
      <form onSubmit={handleAdd} className="flex items-end gap-3">
        <div className="space-y-1.5">
          <label className="text-sm font-medium">IP地址</label>
          <div className="flex gap-2">
            <Input
              placeholder="例如 192.168.1.1"
              value={ip}
              onChange={(e) => setIp(e.target.value)}
              className="w-48"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddCurrentIp}
              className="shrink-0"
            >
              填入当前IP
            </Button>
          </div>
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium">备注（可选）</label>
          <Input
            placeholder="例如 办公室"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-48"
          />
        </div>
        <Button type="submit" disabled={submitting || !ip.trim()}>
          {submitting ? "添加中..." : "添加"}
        </Button>
      </form>

      {/* List */}
      {list.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          {enabled
            ? "白名单为空，所有访问将被拒绝。请添加至少一个IP地址。"
            : "暂无白名单记录。"}
        </p>
      ) : (
        <div className="rounded-md border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="px-4 py-2 text-left font-medium">IP地址</th>
                <th className="px-4 py-2 text-left font-medium">备注</th>
                <th className="px-4 py-2 text-left font-medium">添加时间</th>
                <th className="px-4 py-2 text-right font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {list.map((item) => (
                <tr key={item.id} className="border-b last:border-b-0">
                  <td className="px-4 py-2 font-mono">{item.ip}</td>
                  <td className="px-4 py-2 text-muted-foreground">
                    {item.description || "-"}
                  </td>
                  <td className="px-4 py-2 text-muted-foreground">
                    {new Date(item.createdAt).toLocaleString("zh-CN")}
                  </td>
                  <td className="px-4 py-2 text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:text-destructive"
                      onClick={() => handleDelete(item.id)}
                      disabled={deletingId === item.id}
                    >
                      {deletingId === item.id ? "删除中..." : "删除"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
