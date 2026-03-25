"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface AdminRecord {
  id: string;
  userId: string;
  name: string | null;
  phoneNumber: string | null;
  isSuperAdmin: boolean;
  canManageOrgs: boolean;
  canViewUsageStats: boolean;
  canManageIpWhitelist: boolean;
  canManageUsers: boolean;
  canManageTeams: boolean;
  canManageSkills: boolean;
  canViewConversationStats: boolean;
  canViewUserUsage: boolean;
  canViewAiUsageLogs: boolean;
}

const permissionLabels = {
  canManageOrgs: "企业管理",
  canViewUsageStats: "使用统计",
  canManageIpWhitelist: "IP白名单",
  canManageUsers: "用户管理",
  canManageTeams: "团队管理",
  canManageSkills: "技能管理",
  canViewConversationStats: "对话统计",
  canViewUserUsage: "用量统计",
  canViewAiUsageLogs: "用量记录",
} as const;

type PermissionKey = keyof typeof permissionLabels;

export function AdminManager() {
  const [list, setList] = useState<AdminRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<AdminRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchList = async () => {
    const res = await fetch("/api/admins");
    if (res.ok) {
      const data = await res.json();
      setList(data.list);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchList();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phoneNumber.trim()) return;
    setSubmitting(true);
    setError("");

    const res = await fetch("/api/admins", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phoneNumber: phoneNumber.trim() }),
    });

    if (res.ok) {
      setPhoneNumber("");
      await fetchList();
    } else {
      const data = await res.json();
      setError(data.error || "添加失败");
    }
    setSubmitting(false);
  };

  const handleTogglePermission = async (
    admin: AdminRecord,
    permission: PermissionKey
  ) => {
    const res = await fetch(`/api/admins/${admin.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        [permission]: !admin[permission],
      }),
    });
    if (res.ok) {
      await fetchList();
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const res = await fetch(`/api/admins/${deleteTarget.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      await fetchList();
    }
    setDeleting(false);
    setDeleteTarget(null);
  };

  if (loading) {
    return <p className="text-muted-foreground text-sm">加载中...</p>;
  }

  return (
    <div className="space-y-6">
      {/* Add admin form */}
      <form onSubmit={handleAdd} className="flex items-end gap-3">
        <div className="space-y-1.5">
          <label className="text-sm font-medium">手机号</label>
          <Input
            placeholder="输入用户手机号"
            value={phoneNumber}
            onChange={(e) => {
              setPhoneNumber(e.target.value);
              setError("");
            }}
            className="w-64"
          />
        </div>
        <Button type="submit" disabled={submitting || !phoneNumber.trim()}>
          {submitting ? "添加中..." : "添加管理员"}
        </Button>
        {error && (
          <p className="text-sm text-destructive self-center">{error}</p>
        )}
      </form>

      {/* Admin list */}
      {list.length === 0 ? (
        <p className="text-muted-foreground text-sm">暂无管理员。</p>
      ) : (
        <div className="rounded-md border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="px-4 py-2 text-left font-medium">用户</th>
                <th className="px-4 py-2 text-left font-medium">手机号</th>
                <th className="px-4 py-2 text-left font-medium">角色</th>
                <th className="px-4 py-2 text-center font-medium">
                  企业管理
                </th>
                <th className="px-4 py-2 text-center font-medium">
                  使用统计
                </th>
                <th className="px-4 py-2 text-center font-medium">
                  IP白名单
                </th>
                <th className="px-4 py-2 text-center font-medium">
                  用户管理
                </th>
                <th className="px-4 py-2 text-center font-medium">
                  团队管理
                </th>
                <th className="px-4 py-2 text-center font-medium">
                  技能管理
                </th>
                <th className="px-4 py-2 text-center font-medium">
                  对话统计
                </th>
                <th className="px-4 py-2 text-center font-medium">
                  用量统计
                </th>
                <th className="px-4 py-2 text-center font-medium">
                  用量记录
                </th>
                <th className="px-4 py-2 text-right font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {list.map((admin) => (
                <tr key={admin.id} className="border-b last:border-b-0">
                  <td className="px-4 py-2">
                    {admin.name || "未设置"}
                  </td>
                  <td className="px-4 py-2 font-mono text-muted-foreground">
                    {admin.phoneNumber}
                  </td>
                  <td className="px-4 py-2">
                    {admin.isSuperAdmin ? (
                      <span className="inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                        超级管理员
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                        管理员
                      </span>
                    )}
                  </td>
                  {(
                    Object.keys(permissionLabels) as PermissionKey[]
                  ).map((perm) => (
                    <td key={perm} className="px-4 py-2 text-center">
                      <Switch
                        checked={admin[perm]}
                        onCheckedChange={() =>
                          handleTogglePermission(admin, perm)
                        }
                        disabled={admin.isSuperAdmin}
                      />
                    </td>
                  ))}
                  <td className="px-4 py-2 text-right">
                    {admin.isSuperAdmin ? (
                      <span className="text-xs text-muted-foreground">
                        环境变量配置
                      </span>
                    ) : (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:text-destructive"
                        onClick={() => setDeleteTarget(admin)}
                      >
                        删除
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Delete confirmation */}
      <Dialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>确认删除管理员</DialogTitle>
            <DialogDescription>
              确定要移除管理员「{deleteTarget?.name || deleteTarget?.phoneNumber}
              」的管理权限吗？该用户将不再能访问管理功能。
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              disabled={deleting}
            >
              取消
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={deleting}
            >
              {deleting ? "删除中..." : "确认删除"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
