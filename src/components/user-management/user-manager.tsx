"use client";

import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { format } from "date-fns";

type UserItem = {
  id: string;
  name: string | null;
  phoneNumber: string | null;
  banned: boolean;
  bannedAt: string | null;
  createdAt: string;
  orgId: string | null;
  orgName: string | null;
  orgCode: string | null;
  teams: string[];
};

type OrgOption = {
  id: string;
  name: string;
  code: string;
};

export function UserManager({ isSuperAdmin = false }: { isSuperAdmin?: boolean }) {
  const [users, setUsers] = useState<UserItem[]>([]);
  const [orgOptions, setOrgOptions] = useState<OrgOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [banTarget, setBanTarget] = useState<UserItem | null>(null);
  const [unbanTarget, setUnbanTarget] = useState<UserItem | null>(null);
  const [orgTarget, setOrgTarget] = useState<UserItem | null>(null);
  const [selectedOrgId, setSelectedOrgId] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fetchUsers = useCallback(async (searchQuery?: string, p = 1, showLoading = true) => {
    if (showLoading) setLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchQuery) params.set("search", searchQuery);
      params.set("page", String(p));
      const res = await fetch(`/api/users?${params}`);
      const data = await res.json();
      setUsers(data.list ?? []);
      setOrgOptions(data.orgs ?? []);
      setTotal(data.total ?? 0);
      setTotalPages(data.totalPages ?? 1);
      setPage(data.page ?? 1);
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleSearch = () => {
    fetchUsers(search, 1);
  };

  const goToPage = (p: number) => {
    fetchUsers(search, p);
  };

  const handleBan = async () => {
    if (!banTarget) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/users/${banTarget.id}/ban`, {
        method: "POST",
      });
      if (!res.ok) {
        const data = await res.json();
        alert(data.error || "操作失败");
        return;
      }
      // Optimistic update
      setUsers((prev) =>
        prev.map((u) =>
          u.id === banTarget.id
            ? { ...u, banned: true, bannedAt: new Date().toISOString() }
            : u
        )
      );
      setBanTarget(null);
      // Background sync
      fetchUsers(search, page, false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleUnban = async () => {
    if (!unbanTarget) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/users/${unbanTarget.id}/ban`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json();
        alert(data.error || "操作失败");
        return;
      }
      // Optimistic update
      setUsers((prev) =>
        prev.map((u) =>
          u.id === unbanTarget.id ? { ...u, banned: false, bannedAt: null } : u
        )
      );
      setUnbanTarget(null);
      // Background sync
      fetchUsers(search, page, false);
    } finally {
      setSubmitting(false);
    }
  };

  const openOrgDialog = (u: UserItem) => {
    setOrgTarget(u);
    setSelectedOrgId(u.orgId ?? "");
  };

  const handleChangeOrg = async () => {
    if (!orgTarget || !selectedOrgId) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/users/${orgTarget.id}/org`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orgId: selectedOrgId }),
      });
      if (!res.ok) {
        const data = await res.json();
        alert(data.error || "操作失败");
        return;
      }
      // Optimistic update
      const newOrg = orgOptions.find((o) => o.id === selectedOrgId);
      setUsers((prev) =>
        prev.map((u) =>
          u.id === orgTarget.id
            ? {
                ...u,
                orgId: selectedOrgId,
                orgName: newOrg?.name ?? null,
                orgCode: newOrg?.code ?? null,
              }
            : u
        )
      );
      setOrgTarget(null);
      // Background sync
      fetchUsers(search, page, false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Search */}
      <div className="flex gap-2">
        <Input
          placeholder="搜索手机号或姓名..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSearch()}
          className="max-w-sm"
        />
        <Button variant="outline" onClick={handleSearch}>
          搜索
        </Button>
      </div>

      {/* User List */}
      {loading ? (
        <p className="text-muted-foreground text-sm">加载中...</p>
      ) : users.length === 0 ? (
        <p className="text-muted-foreground text-sm">暂无用户</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="px-4 py-3 text-left font-medium">姓名</th>
                <th className="px-4 py-3 text-left font-medium">手机号</th>
                <th className="px-4 py-3 text-left font-medium">企业</th>
                <th className="px-4 py-3 text-left font-medium">团队</th>
                <th className="px-4 py-3 text-left font-medium">注册时间</th>
                <th className="px-4 py-3 text-left font-medium">状态</th>
                <th className="px-4 py-3 text-left font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b last:border-0">
                  <td className="px-4 py-3">{u.name || "-"}</td>
                  <td className="px-4 py-3 font-mono text-xs">
                    {u.phoneNumber || "-"}
                  </td>
                  <td className="px-4 py-3">
                    {u.orgName ? (
                      <span title={u.orgCode ?? ""}>
                        {u.orgName}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">未绑定</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {u.teams.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {u.teams.map((org) => (
                          <Badge key={org} variant="secondary" className="text-xs">
                            {org}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <span className="text-muted-foreground">-</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {format(new Date(u.createdAt), "yyyy-MM-dd HH:mm")}
                  </td>
                  <td className="px-4 py-3">
                    {u.banned ? (
                      <Badge variant="destructive">已禁用</Badge>
                    ) : (
                      <Badge variant="secondary">正常</Badge>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openOrgDialog(u)}
                      >
                        修改企业
                      </Button>
                      {isSuperAdmin && (u.banned ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setUnbanTarget(u)}
                        >
                          解除禁用
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => setBanTarget(u)}
                        >
                          禁用
                        </Button>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {!loading && totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            共 {total} 个用户，第 {page}/{totalPages} 页
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => goToPage(page - 1)}
            >
              上一页
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => goToPage(page + 1)}
            >
              下一页
            </Button>
          </div>
        </div>
      )}

      {/* Ban Confirmation Dialog */}
      <Dialog open={!!banTarget} onOpenChange={() => setBanTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>确认禁用用户</DialogTitle>
            <DialogDescription>
              确定要禁用用户 &quot;{banTarget?.name || banTarget?.phoneNumber}&quot;
              吗？禁用后该用户将无法访问系统。
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBanTarget(null)}>
              取消
            </Button>
            <Button
              variant="destructive"
              onClick={handleBan}
              disabled={submitting}
            >
              {submitting ? "处理中..." : "确认禁用"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Unban Confirmation Dialog */}
      <Dialog open={!!unbanTarget} onOpenChange={() => setUnbanTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>确认解除禁用</DialogTitle>
            <DialogDescription>
              确定要解除用户 &quot;{unbanTarget?.name || unbanTarget?.phoneNumber}&quot;
              的禁用状态吗？
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setUnbanTarget(null)}>
              取消
            </Button>
            <Button onClick={handleUnban} disabled={submitting}>
              {submitting ? "处理中..." : "确认解除"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Change Invite Code Dialog */}
      <Dialog
        open={!!orgTarget}
        onOpenChange={() => setOrgTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>修改企业</DialogTitle>
            <DialogDescription>
              为用户 &quot;{orgTarget?.name || orgTarget?.phoneNumber}&quot;
              {orgTarget?.orgName
                ? `（当前: ${orgTarget.orgName}）`
                : "（当前未绑定）"}
              选择新的企业。
            </DialogDescription>
          </DialogHeader>
          <Select
            value={selectedOrgId}
            onValueChange={setSelectedOrgId}
          >
            <SelectTrigger>
              <SelectValue placeholder="选择企业" />
            </SelectTrigger>
            <SelectContent>
              {orgOptions.map((o) => (
                <SelectItem key={o.id} value={o.id}>
                  {o.name}（{o.code}）
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setOrgTarget(null)}
            >
              取消
            </Button>
            <Button
              onClick={handleChangeOrg}
              disabled={submitting || !selectedOrgId}
            >
              {submitting ? "处理中..." : "确认修改"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
