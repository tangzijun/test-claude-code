"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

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

type CatalogRecord = {
  id: string;
  integrationKey: string;
  displayName: string;
  description: string;
  endpoint: string;
  status: "active" | "disabled";
  updatedAt: string | Date;
};

type FormState = {
  integrationKey: string;
  displayName: string;
  description: string;
  endpoint: string;
  status: "active" | "disabled";
};

const EMPTY_FORM: FormState = {
  integrationKey: "",
  displayName: "",
  description: "",
  endpoint: "",
  status: "active",
};

export function ManagedIntegrationCatalogManager() {
  const [list, setList] = useState<CatalogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [togglingKey, setTogglingKey] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);

  async function loadList() {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/managed-integrations", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || "加载 MCP 服务目录失败");
      }
      setList(data.list ?? []);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "加载 MCP 服务目录失败");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadList();
  }, []);

  function openCreateDialog() {
    setEditingKey(null);
    setForm(EMPTY_FORM);
    setDialogOpen(true);
  }

  function openEditDialog(item: CatalogRecord) {
    setEditingKey(item.integrationKey);
    setForm({
      integrationKey: item.integrationKey,
      displayName: item.displayName,
      description: item.description,
      endpoint: item.endpoint,
      status: item.status,
    });
    setDialogOpen(true);
  }

  async function submitForm() {
    setSubmitting(true);

    try {
      const res = await fetch(
        editingKey
          ? `/api/admin/managed-integrations/${editingKey}`
          : "/api/admin/managed-integrations",
        {
          method: editingKey ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        }
      );
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || "保存 MCP 服务失败");
      }

      toast.success(editingKey ? "MCP 服务已更新" : "MCP 服务已创建");
      setDialogOpen(false);
      await loadList();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "保存 MCP 服务失败");
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleStatus(item: CatalogRecord) {
    setTogglingKey(item.integrationKey);
    try {
      const nextStatus = item.status === "active" ? "disabled" : "active";
      const res = await fetch(`/api/admin/managed-integrations/${item.integrationKey}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: item.displayName,
          description: item.description,
          endpoint: item.endpoint,
          status: nextStatus,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || "更新服务状态失败");
      }

      setList((current) =>
        current.map((record) =>
          record.integrationKey === item.integrationKey
            ? { ...record, status: nextStatus }
            : record
        )
      );
      toast.success(nextStatus === "active" ? "MCP 服务已上架" : "MCP 服务已停用");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "更新服务状态失败");
    } finally {
      setTogglingKey(null);
    }
  }

  if (loading) {
    return <p className="text-sm text-muted-foreground">加载中...</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="text-sm text-muted-foreground">
          管理平台级 MCP 服务目录。企业页和数字员工页会直接消费这里的目录数据。
        </div>
        <Button onClick={openCreateDialog}>新增 MCP 服务</Button>
      </div>

      {list.length === 0 ? (
        <div className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
          暂无 MCP 服务，请先新增。
        </div>
      ) : (
        <div className="space-y-4">
          {list.map((item) => (
            <div key={item.id} className="rounded-xl border bg-white p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold">{item.displayName}</h2>
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                        item.status === "active"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {item.status === "active" ? "active" : "disabled"}
                    </span>
                  </div>
                  <div className="font-mono text-xs text-muted-foreground">{item.integrationKey}</div>
                  <p className="text-sm text-slate-700">{item.description}</p>
                  <div className="text-xs text-muted-foreground">
                    <span className="font-medium">Endpoint：</span>
                    {item.endpoint}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <Button variant="outline" size="sm" onClick={() => openEditDialog(item)}>
                    编辑
                  </Button>
                  <Button
                    variant={item.status === "active" ? "secondary" : "default"}
                    size="sm"
                    disabled={togglingKey === item.integrationKey}
                    onClick={() => void toggleStatus(item)}
                  >
                    {item.status === "active" ? "停用" : "上架"}
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingKey ? "编辑 MCP 服务" : "新增 MCP 服务"}</DialogTitle>
            <DialogDescription>
              维护平台级托管 MCP 服务目录。`integrationKey` 创建后不可修改。
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">integrationKey</label>
              <Input
                value={form.integrationKey}
                disabled={Boolean(editingKey)}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    integrationKey: event.target.value,
                  }))
                }
                placeholder="例如 dingtalk"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">显示名称</label>
              <Input
                value={form.displayName}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    displayName: event.target.value,
                  }))
                }
                placeholder="例如 钉钉 MCP"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">描述</label>
              <textarea
                value={form.description}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    description: event.target.value,
                  }))
                }
                rows={3}
                className="w-full rounded-md border px-3 py-2 text-sm"
                placeholder="描述这个 MCP 服务提供的能力"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Endpoint</label>
              <Input
                value={form.endpoint}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    endpoint: event.target.value,
                  }))
                }
                placeholder="http://localhost:4318"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="ghost" onClick={() => setDialogOpen(false)}>
              取消
            </Button>
            <Button onClick={() => void submitForm()} disabled={submitting}>
              {submitting ? "保存中..." : editingKey ? "保存修改" : "创建服务"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
