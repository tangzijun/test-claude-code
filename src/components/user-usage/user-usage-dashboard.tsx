"use client";

import { useEffect, useState, useCallback } from "react";
import { format, subDays } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { MODELS } from "@/lib/ai/models";

interface ModelUsage {
  promptTokens: number;
  completionTokens: number;
  cost: number;
  conversationCount: number;
}

interface UserRow {
  userId: string;
  userName: string | null;
  userPhone: string | null;
  conversationCount: number;
  messageCount: number;
  promptTokens: number;
  completionTokens: number;
  cost: number;
  models: Record<string, ModelUsage>;
}

interface Summary {
  totalUsers: number;
  totalConversations: number;
  totalPromptTokens: number;
  totalCompletionTokens: number;
  totalCost: number;
}

interface StatsData {
  summary: Summary;
  users: UserRow[];
}

type QuickRange = "today" | "7days" | "30days";

function formatDate(d: Date) {
  return format(d, "yyyy-MM-dd");
}

function formatNumber(n: number) {
  return n.toLocaleString("zh-CN");
}

function getModelLabel(modelId: string) {
  return MODELS.find((m) => m.value === modelId)?.label ?? modelId;
}

export function UserUsageDashboard() {
  const today = formatDate(new Date());
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [data, setData] = useState<StatsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeRange, setActiveRange] = useState<QuickRange>("today");
  const [selectedUser, setSelectedUser] = useState<UserRow | null>(null);

  const fetchStats = useCallback(async (fromDate: string, toDate: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/user-usage?from=${fromDate}&to=${toDate}`);
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats(from, to);
  }, [from, to, fetchStats]);

  const handleQuickRange = (range: QuickRange) => {
    const now = new Date();
    setActiveRange(range);
    setTo(formatDate(now));
    switch (range) {
      case "today":
        setFrom(formatDate(now));
        break;
      case "7days":
        setFrom(formatDate(subDays(now, 6)));
        break;
      case "30days":
        setFrom(formatDate(subDays(now, 29)));
        break;
    }
  };

  const handleFromChange = (value: string) => {
    setFrom(value);
    setActiveRange(undefined as unknown as QuickRange);
  };

  const handleToChange = (value: string) => {
    setTo(value);
    setActiveRange(undefined as unknown as QuickRange);
  };

  const summaryCards = data
    ? [
        { title: "用户数", value: formatNumber(data.summary.totalUsers) },
        { title: "对话数", value: formatNumber(data.summary.totalConversations) },
        { title: "输入 Tokens", value: formatNumber(data.summary.totalPromptTokens) },
        { title: "输出 Tokens", value: formatNumber(data.summary.totalCompletionTokens) },
        { title: "总费用 (USD)", value: `$${data.summary.totalCost.toFixed(4)}` },
      ]
    : [];

  return (
    <div className="space-y-6">
      {/* Date controls */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <label className="text-sm font-medium whitespace-nowrap">从</label>
          <input
            type="date"
            value={from}
            max={to}
            onChange={(e) => handleFromChange(e.target.value)}
            className="rounded-md border bg-background px-3 py-1.5 text-sm"
          />
        </div>
        <div className="flex items-center gap-2">
          <label className="text-sm font-medium whitespace-nowrap">至</label>
          <input
            type="date"
            value={to}
            min={from}
            max={today}
            onChange={(e) => handleToChange(e.target.value)}
            className="rounded-md border bg-background px-3 py-1.5 text-sm"
          />
        </div>
        <div className="flex gap-1">
          {(
            [
              { key: "today", label: "今天" },
              { key: "7days", label: "近7天" },
              { key: "30days", label: "近30天" },
            ] as const
          ).map(({ key, label }) => (
            <Button
              key={key}
              variant={activeRange === key ? "default" : "outline"}
              size="sm"
              onClick={() => handleQuickRange(key)}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>

      {loading ? (
        <p className="text-muted-foreground text-sm">加载中...</p>
      ) : !data ? (
        <p className="text-muted-foreground text-sm">加载失败，请重试。</p>
      ) : (
        <>
          {/* Summary cards */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            {summaryCards.map((card) => (
              <Card key={card.title} className="py-4">
                <CardHeader className="pb-0">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    {card.title}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{card.value}</div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* User table */}
          {data.users.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              所选日期范围内暂无用量数据。
            </p>
          ) : (
            <div className="rounded-md border">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/50">
                      <th className="px-4 py-2 text-left font-medium">用户</th>
                      <th className="px-4 py-2 text-right font-medium">对话数</th>
                      <th className="px-4 py-2 text-right font-medium">消息数</th>
                      <th className="px-4 py-2 text-right font-medium">输入 Tokens</th>
                      <th className="px-4 py-2 text-right font-medium">输出 Tokens</th>
                      <th className="px-4 py-2 text-right font-medium">费用</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.users.map((row) => (
                      <tr
                        key={row.userId}
                        className="border-b last:border-b-0 cursor-pointer hover:bg-muted/50 transition-colors"
                        onClick={() => setSelectedUser(row)}
                      >
                        <td className="px-4 py-2 whitespace-nowrap">
                          {row.userName || row.userPhone || "-"}
                        </td>
                        <td className="px-4 py-2 text-right tabular-nums">
                          {formatNumber(row.conversationCount)}
                        </td>
                        <td className="px-4 py-2 text-right tabular-nums">
                          {formatNumber(row.messageCount)}
                        </td>
                        <td className="px-4 py-2 text-right tabular-nums">
                          {formatNumber(row.promptTokens)}
                        </td>
                        <td className="px-4 py-2 text-right tabular-nums">
                          {formatNumber(row.completionTokens)}
                        </td>
                        <td className="px-4 py-2 text-right tabular-nums">
                          {row.cost > 0 ? `$${row.cost.toFixed(4)}` : "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* User detail dialog - per-model breakdown */}
      <Dialog
        open={!!selectedUser}
        onOpenChange={(open) => {
          if (!open) setSelectedUser(null);
        }}
      >
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {selectedUser?.userName || selectedUser?.userPhone || "未知用户"}
            </DialogTitle>
            <DialogDescription>
              {selectedUser && (
                <>
                  对话 {formatNumber(selectedUser.conversationCount)} 次 ·
                  消息 {formatNumber(selectedUser.messageCount)} 条 ·
                  输入 {formatNumber(selectedUser.promptTokens)} tokens /
                  输出 {formatNumber(selectedUser.completionTokens)} tokens ·
                  费用 {selectedUser.cost > 0 ? `$${selectedUser.cost.toFixed(4)}` : "-"}
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          {selectedUser && Object.keys(selectedUser.models).length > 0 && (
            <div className="rounded-md border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="px-4 py-2 text-left font-medium">模型</th>
                    <th className="px-4 py-2 text-right font-medium">对话数</th>
                    <th className="px-4 py-2 text-right font-medium">输入 Tokens</th>
                    <th className="px-4 py-2 text-right font-medium">输出 Tokens</th>
                    <th className="px-4 py-2 text-right font-medium">费用</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(selectedUser.models)
                    .sort(([, a], [, b]) => b.cost - a.cost)
                    .map(([modelId, usage]) => (
                      <tr key={modelId} className="border-b last:border-b-0">
                        <td className="px-4 py-2 whitespace-nowrap">
                          {getModelLabel(modelId)}
                        </td>
                        <td className="px-4 py-2 text-right tabular-nums">
                          {formatNumber(usage.conversationCount)}
                        </td>
                        <td className="px-4 py-2 text-right tabular-nums">
                          {formatNumber(usage.promptTokens)}
                        </td>
                        <td className="px-4 py-2 text-right tabular-nums">
                          {formatNumber(usage.completionTokens)}
                        </td>
                        <td className="px-4 py-2 text-right tabular-nums">
                          {usage.cost > 0 ? `$${usage.cost.toFixed(4)}` : "-"}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
