"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface Plan {
  id: string;
  name: string;
  description: string | null;
  monthlyPrice: string;
  yearlyPrice: string;
  monthlyQuota: string;
  status: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export function PlanManager() {
  const [list, setList] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [monthlyPrice, setMonthlyPrice] = useState("");
  const [yearlyPrice, setYearlyPrice] = useState("");
  const [monthlyQuota, setMonthlyQuota] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [editTarget, setEditTarget] = useState<Plan | null>(null);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editMonthlyPrice, setEditMonthlyPrice] = useState("");
  const [editYearlyPrice, setEditYearlyPrice] = useState("");
  const [editMonthlyQuota, setEditMonthlyQuota] = useState("");
  const [editSortOrder, setEditSortOrder] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchList = useCallback(async () => {
    const res = await fetch("/api/admin/plans");
    if (res.ok) {
      const data = await res.json();
      setList(data.list);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    const res = await fetch("/api/admin/plans", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: name.trim(),
        monthlyPrice: monthlyPrice || "0",
        yearlyPrice: yearlyPrice || "0",
        monthlyQuota: monthlyQuota || "0",
        sortOrder: 0,
      }),
    });
    if (res.ok) {
      setName("");
      setMonthlyPrice("");
      setYearlyPrice("");
      setMonthlyQuota("");
      await fetchList();
    }
    setSubmitting(false);
  };

  const openEdit = (item: Plan) => {
    setEditTarget(item);
    setEditName(item.name);
    setEditDescription(item.description || "");
    setEditMonthlyPrice(item.monthlyPrice);
    setEditYearlyPrice(item.yearlyPrice);
    setEditMonthlyQuota(item.monthlyQuota);
    setEditSortOrder(String(item.sortOrder));
  };

  const handleSave = async () => {
    if (!editTarget || !editName.trim()) return;
    setSaving(true);
    const res = await fetch(`/api/admin/plans/${editTarget.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: editName.trim(),
        description: editDescription.trim() || null,
        monthlyPrice: editMonthlyPrice,
        yearlyPrice: editYearlyPrice,
        monthlyQuota: editMonthlyQuota,
        sortOrder: Number(editSortOrder) || 0,
      }),
    });
    if (res.ok) {
      await fetchList();
      setEditTarget(null);
    }
    setSaving(false);
  };

  const handleToggleStatus = async (item: Plan) => {
    const newStatus = item.status === "active" ? "archived" : "active";
    const res = await fetch(`/api/admin/plans/${item.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: newStatus }),
    });
    if (res.ok) {
      await fetchList();
    }
  };

  if (loading) {
    return <p className="text-muted-foreground text-sm">加载中...</p>;
  }

  return (
    <div className="space-y-6">
      {/* Add form */}
      <form onSubmit={handleAdd} className="flex items-end gap-3">
        <div className="space-y-1.5">
          <label className="text-sm font-medium">名称</label>
          <Input
            placeholder="套餐名称"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-40"
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium">月付价格</label>
          <Input
            type="number"
            step="0.01"
            min={0}
            placeholder="0.00"
            value={monthlyPrice}
            onChange={(e) => setMonthlyPrice(e.target.value)}
            className="w-28"
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium">年付价格</label>
          <Input
            type="number"
            step="0.01"
            min={0}
            placeholder="0.00"
            value={yearlyPrice}
            onChange={(e) => setYearlyPrice(e.target.value)}
            className="w-28"
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium">月额度</label>
          <Input
            type="number"
            step="0.01"
            min={0}
            placeholder="0.00"
            value={monthlyQuota}
            onChange={(e) => setMonthlyQuota(e.target.value)}
            className="w-28"
          />
        </div>
        <Button type="submit" disabled={submitting || !name.trim()}>
          {submitting ? "创建中..." : "创建套餐"}
        </Button>
      </form>

      {/* List */}
      {list.length === 0 ? (
        <p className="text-muted-foreground text-sm">暂无套餐，请创建一个。</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="px-4 py-2 text-left font-medium">名称</th>
                <th className="px-4 py-2 text-left font-medium">月付价格</th>
                <th className="px-4 py-2 text-left font-medium">年付价格</th>
                <th className="px-4 py-2 text-left font-medium">月额度</th>
                <th className="px-4 py-2 text-left font-medium">状态</th>
                <th className="px-4 py-2 text-left font-medium">排序</th>
                <th className="px-4 py-2 text-right font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {list.map((item) => (
                <tr key={item.id} className="border-b last:border-b-0">
                  <td className="px-4 py-2">{item.name}</td>
                  <td className="px-4 py-2">&yen;{item.monthlyPrice}</td>
                  <td className="px-4 py-2">&yen;{item.yearlyPrice}</td>
                  <td className="px-4 py-2">&yen;{item.monthlyQuota}</td>
                  <td className="px-4 py-2">
                    {item.status === "active" ? (
                      <Badge variant="secondary">活跃</Badge>
                    ) : (
                      <Badge variant="outline">已归档</Badge>
                    )}
                  </td>
                  <td className="px-4 py-2 text-muted-foreground">
                    {item.sortOrder}
                  </td>
                  <td className="px-4 py-2 text-right">
                    <div className="flex items-center justify-end gap-1">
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
                        onClick={() => handleToggleStatus(item)}
                      >
                        {item.status === "active" ? "归档" : "恢复"}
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
      <Dialog
        open={!!editTarget}
        onOpenChange={(open) => {
          if (!open) setEditTarget(null);
        }}
      >
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>编辑套餐</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-4 py-2">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">名称</label>
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">描述</label>
              <Input
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                placeholder="套餐描述（可选）"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">月付价格</label>
              <Input
                type="number"
                step="0.01"
                min={0}
                value={editMonthlyPrice}
                onChange={(e) => setEditMonthlyPrice(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">年付价格</label>
              <Input
                type="number"
                step="0.01"
                min={0}
                value={editYearlyPrice}
                onChange={(e) => setEditYearlyPrice(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">月额度</label>
              <Input
                type="number"
                step="0.01"
                min={0}
                value={editMonthlyQuota}
                onChange={(e) => setEditMonthlyQuota(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">排序</label>
              <Input
                type="number"
                min={0}
                value={editSortOrder}
                onChange={(e) => setEditSortOrder(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setEditTarget(null)}
              disabled={saving}
            >
              取消
            </Button>
            <Button onClick={handleSave} disabled={saving || !editName.trim()}>
              {saving ? "保存中..." : "保存"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
