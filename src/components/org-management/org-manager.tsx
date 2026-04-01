"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface OrgRecord {
  id: string;
  name: string;
  code: string;
  createdAt: string;
  ownerName: string | null;
  bindCount: number;
  balance: string | null;
  quotaBalance: string | null;
  planName: string | null;
  subscriptionEndDate: string | null;
  subscriptionStatus: string | null;
}

export function OrgManager() {
  const [list, setList] = useState<OrgRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [regeneratingId, setRegeneratingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<OrgRecord | null>(null);
  const [editTarget, setEditTarget] = useState<OrgRecord | null>(null);
  const [editName, setEditName] = useState("");
  const [saving, setSaving] = useState(false);
  const [adjustTarget, setAdjustTarget] = useState<OrgRecord | null>(null);
  const [adjustAmount, setAdjustAmount] = useState("");
  const [adjustDesc, setAdjustDesc] = useState("");
  const [adjusting, setAdjusting] = useState(false);
  const [subscribeTarget, setSubscribeTarget] = useState<OrgRecord | null>(null);
  const [planList, setPlanList] = useState<Array<{id: string; name: string; monthlyQuota: string; monthlyPrice: string; yearlyPrice: string}>>([]);
  const [selectedPlanId, setSelectedPlanId] = useState("");
  const [selectedCycle, setSelectedCycle] = useState<"monthly" | "yearly">("monthly");
  const [subscribing, setSubscribing] = useState(false);

  const fetchList = async () => {
    const res = await fetch("/api/orgs");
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
    if (!name.trim()) return;
    setSubmitting(true);
    const res = await fetch("/api/orgs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim() }),
    });
    if (res.ok) {
      setName("");
      await fetchList();
    }
    setSubmitting(false);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeletingId(deleteTarget.id);
    const res = await fetch(`/api/orgs/${deleteTarget.id}`, { method: "DELETE" });
    if (res.ok) {
      await fetchList();
    }
    setDeletingId(null);
    setDeleteTarget(null);
  };

  const handleRegenerate = async (id: string) => {
    setRegeneratingId(id);
    const res = await fetch(`/api/orgs/${id}/regenerate`, {
      method: "POST",
    });
    if (res.ok) {
      await fetchList();
    }
    setRegeneratingId(null);
  };

  const openEdit = (item: OrgRecord) => {
    setEditTarget(item);
    setEditName(item.name);
  };

  const handleSave = async () => {
    if (!editTarget || !editName.trim()) return;
    setSaving(true);
    const res = await fetch(`/api/orgs/${editTarget.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: editName.trim(),
      }),
    });
    if (res.ok) {
      await fetchList();
      setEditTarget(null);
    }
    setSaving(false);
  };

  const getInviteLink = (code: string) => {
    return `${window.location.origin}/auth/bind-invite?code=${code}`;
  };

  const handleCopyLink = async (item: OrgRecord) => {
    try {
      const link = getInviteLink(item.code);
      const text = `企业邀请码:${item.name}邀请您加入数字分身AI提效平台:${link}`;
      await navigator.clipboard.writeText(text);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // fallback: ignore
    }
  };

  const handleAdjustBalance = async () => {
    if (!adjustTarget || !adjustAmount || !adjustDesc.trim()) return;
    setAdjusting(true);
    const res = await fetch(`/api/admin/orgs/${adjustTarget.id}/adjust-balance`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount: parseFloat(adjustAmount), description: adjustDesc.trim() }),
    });
    if (res.ok) {
      await fetchList();
      setAdjustTarget(null);
      setAdjustAmount("");
      setAdjustDesc("");
    }
    setAdjusting(false);
  };

  const openSubscribeDialog = async (item: OrgRecord) => {
    try {
      const res = await fetch("/api/admin/plans");
      if (res.ok) {
        const data = await res.json();
        const activePlans = (data.list ?? data).filter((p: { status: string }) => p.status === "active");
        setPlanList(activePlans);
      }
    } catch {
      // ignore
    }
    setSelectedPlanId("");
    setSelectedCycle("monthly");
    setSubscribeTarget(item);
  };

  const handleSubscribe = async () => {
    if (!subscribeTarget || !selectedPlanId) return;
    setSubscribing(true);
    const res = await fetch(`/api/admin/orgs/${subscribeTarget.id}/subscribe`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ planId: selectedPlanId, cycle: selectedCycle }),
    });
    if (res.ok) {
      await fetchList();
      setSubscribeTarget(null);
    }
    setSubscribing(false);
  };

  if (loading) {
    return <p className="text-muted-foreground text-sm">加载中...</p>;
  }

  return (
    <div className="space-y-6">
      {/* Add form */}
      <form onSubmit={handleAdd} className="flex items-end gap-3">
        <div className="space-y-1.5 space-x-1.5">
          <label className="text-sm font-medium">企业</label>
          <Input
            placeholder="企业名称"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-64"
          />
        </div>
        <Button type="submit" disabled={submitting || !name.trim()}>
          {submitting ? "创建中..." : "创建邀请码"}
        </Button>
      </form>

      {/* List */}
      {list.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          暂无邀请码，请创建一个。
        </p>
      ) : (
        <div className="rounded-md border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="px-4 py-2 text-left font-medium">名称</th>
                <th className="px-4 py-2 text-left font-medium">创建者</th>
                <th className="px-4 py-2 text-left font-medium">邀请码</th>
                <th className="px-4 py-2 text-left font-medium">成员数</th>
                <th className="px-4 py-2 text-left font-medium">套餐</th>
                <th className="px-4 py-2 text-right font-medium">余额</th>
                <th className="px-4 py-2 text-right font-medium">套餐额度</th>
                <th className="px-4 py-2 text-right font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {list.map((item) => (
                <tr key={item.id} className="border-b last:border-b-0">
                  <td className="px-4 py-2">{item.name}</td>
                  <td className="px-4 py-2 text-muted-foreground">{item.ownerName ?? "-"}</td>
                  <td className="px-4 py-2 font-mono">{item.code}</td>
                  <td className="px-4 py-2 text-muted-foreground">
                    {item.bindCount}
                  </td>
                  <td className="px-4 py-2 text-muted-foreground">
                    {item.planName ?? <span className="text-muted-foreground/50">无</span>}
                  </td>
                  <td className="px-4 py-2 text-right font-mono text-xs">
                    ¥{parseFloat(item.balance ?? "0").toFixed(2)}
                  </td>
                  <td className="px-4 py-2 text-right font-mono text-xs">
                    ¥{parseFloat(item.quotaBalance ?? "0").toFixed(2)}
                  </td>
                  <td className="px-4 py-2 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleCopyLink(item)}
                      >
                        {copiedId === item.id ? "已复制" : "复制链接"}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openEdit(item)}
                      >
                        编辑
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRegenerate(item.id)}
                        disabled={regeneratingId === item.id}
                      >
                        {regeneratingId === item.id ? "更换中..." : "更换码"}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openSubscribeDialog(item)}
                      >
                        分配套餐
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => { setAdjustTarget(item); setAdjustAmount(""); setAdjustDesc(""); }}
                      >
                        调整余额
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:text-destructive"
                        onClick={() => setDeleteTarget(item)}
                      >
                        删除
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Edit dialog */}
      <Dialog open={!!editTarget} onOpenChange={(open) => { if (!open) setEditTarget(null); }}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>编辑邀请码</DialogTitle>
            <DialogDescription>
              修改邀请码「{editTarget?.code}」的名称。
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4 py-2">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">名称</label>
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditTarget(null)} disabled={saving}>
              取消
            </Button>
            <Button onClick={handleSave} disabled={saving || !editName.trim()}>
              {saving ? "保存中..." : "保存"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Balance adjustment dialog */}
      <Dialog open={!!adjustTarget} onOpenChange={(open) => { if (!open) setAdjustTarget(null); }}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>调整余额</DialogTitle>
            <DialogDescription>
              为企业「{adjustTarget?.name}」调整充值余额。正数为充入，负数为扣除。
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4 py-2">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">金额（元）</label>
              <Input
                type="number"
                step="0.01"
                placeholder="正数充入，负数扣除"
                value={adjustAmount}
                onChange={(e) => setAdjustAmount(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">说明</label>
              <Input
                placeholder="调整原因"
                value={adjustDesc}
                onChange={(e) => setAdjustDesc(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAdjustTarget(null)} disabled={adjusting}>
              取消
            </Button>
            <Button onClick={handleAdjustBalance} disabled={adjusting || !adjustAmount || !adjustDesc.trim()}>
              {adjusting ? "处理中..." : "确认调整"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Subscribe dialog */}
      <Dialog open={!!subscribeTarget} onOpenChange={(open) => { if (!open) setSubscribeTarget(null); }}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>分配套餐</DialogTitle>
            <DialogDescription>
              为企业「{subscribeTarget?.name}」分配套餐
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4 py-2">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">套餐</label>
              <select
                className="w-full rounded-md border px-3 py-2 text-sm"
                value={selectedPlanId}
                onChange={(e) => setSelectedPlanId(e.target.value)}
              >
                <option value="">请选择套餐</option>
                {planList.map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.name}（月额度 ¥{parseFloat(plan.monthlyQuota).toFixed(2)}）
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">付费周期</label>
              <div className="flex gap-2">
                <button type="button" className={`px-4 py-2 rounded-md text-sm font-medium ${selectedCycle === "monthly" ? "bg-primary text-primary-foreground" : "bg-muted"}`} onClick={() => setSelectedCycle("monthly")}>月付</button>
                <button type="button" className={`px-4 py-2 rounded-md text-sm font-medium ${selectedCycle === "yearly" ? "bg-primary text-primary-foreground" : "bg-muted"}`} onClick={() => setSelectedCycle("yearly")}>年付</button>
              </div>
            </div>
            {selectedPlanId && (
              <div className="text-sm text-muted-foreground">
                价格：¥{parseFloat(
                  (planList.find((p) => p.id === selectedPlanId)?.[selectedCycle === "monthly" ? "monthlyPrice" : "yearlyPrice"]) ?? "0"
                ).toFixed(2)}
                {selectedCycle === "monthly" ? " / 月" : " / 年"}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSubscribeTarget(null)} disabled={subscribing}>
              取消
            </Button>
            <Button onClick={handleSubscribe} disabled={subscribing || !selectedPlanId}>
              {subscribing ? "处理中..." : "确认分配"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation dialog */}
      <Dialog open={!!deleteTarget} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>确认删除邀请码</DialogTitle>
            <DialogDescription>
              删除邀请码「{deleteTarget?.name}」后，已绑定该邀请码的用户将无法继续使用系统。此操作不可撤销。
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)} disabled={!!deletingId}>
              取消
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={!!deletingId}>
              {deletingId ? "删除中..." : "确认删除"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
