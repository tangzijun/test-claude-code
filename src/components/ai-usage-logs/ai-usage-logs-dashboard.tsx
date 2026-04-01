"use client";

import { useEffect, useState, useCallback } from "react";
import { format, subDays } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface UsageLogRow {
  id: string;
  userId: string;
  userName: string | null;
  userPhone: string | null;
  source: string;
  messageId: string | null;
  conversationId: string | null;
  model: string | null;
  promptTokens: number | null;
  completionTokens: number | null;
  cacheReadTokens: number | null;
  cacheWriteTokens: number | null;
  reasoningTokens: number | null;
  generationId: string | null;
  gatewayCost: number | null;
  marketCost: number | null;
  createdAt: string;
}

interface Summary {
  totalRecords: number;
  totalCost: number;
  totalPromptTokens: number;
  totalCompletionTokens: number;
}

interface LogsData {
  summary: Summary;
  logs: UsageLogRow[];
}

type QuickRange = "today" | "7days" | "30days";

function formatDate(d: Date) {
  return format(d, "yyyy-MM-dd");
}

function formatNumber(n: number) {
  return n.toLocaleString("zh-CN");
}

const SOURCE_LABELS: Record<string, string> = {
  chat: "对话",
  "skill-generate": "Agent 生成",
};

export function AiUsageLogsDashboard() {
  const today = formatDate(new Date());
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [data, setData] = useState<LogsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeRange, setActiveRange] = useState<QuickRange>("today");
  const [sourceFilter, setSourceFilter] = useState<string>("all");

  const fetchLogs = useCallback(async (fromDate: string, toDate: string) => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/ai-usage-logs?from=${fromDate}&to=${toDate}`
      );
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLogs(from, to);
  }, [from, to, fetchLogs]);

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

  const filteredLogs = data
    ? sourceFilter === "all"
      ? data.logs
      : data.logs.filter((l) => l.source === sourceFilter)
    : [];

  const filteredSummary = {
    totalRecords: filteredLogs.length,
    totalPromptTokens: filteredLogs.reduce((s, l) => s + (l.promptTokens ?? 0), 0),
    totalCompletionTokens: filteredLogs.reduce((s, l) => s + (l.completionTokens ?? 0), 0),
    totalCost: filteredLogs.reduce((s, l) => s + (l.gatewayCost ?? 0), 0),
  };

  const summaryCards = data
    ? [
        { title: "调用次数", value: formatNumber(filteredSummary.totalRecords) },
        { title: "输入 Tokens", value: formatNumber(filteredSummary.totalPromptTokens) },
        { title: "输出 Tokens", value: formatNumber(filteredSummary.totalCompletionTokens) },
        { title: "总费用 (USD)", value: `$${filteredSummary.totalCost.toFixed(4)}` },
      ]
    : [];

  // Collect unique sources for filter
  const sources = data
    ? Array.from(new Set(data.logs.map((l) => l.source)))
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
        {sources.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-muted-foreground">来源</span>
            <div className="flex gap-1">
              <Button
                variant={sourceFilter === "all" ? "default" : "outline"}
                size="sm"
                onClick={() => setSourceFilter("all")}
              >
                全部
              </Button>
              {sources.map((s) => (
                <Button
                  key={s}
                  variant={sourceFilter === s ? "default" : "outline"}
                  size="sm"
                  onClick={() => setSourceFilter(s)}
                >
                  {SOURCE_LABELS[s] || s}
                </Button>
              ))}
            </div>
          </div>
        )}
      </div>

      {loading ? (
        <p className="text-muted-foreground text-sm">加载中...</p>
      ) : !data ? (
        <p className="text-muted-foreground text-sm">加载失败，请重试。</p>
      ) : (
        <>
          {/* Summary cards */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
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

          {/* Logs table */}
          {filteredLogs.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              所选日期范围内暂无用量记录。
            </p>
          ) : (
            <div className="rounded-md border">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/50">
                      <th className="px-4 py-2 text-left font-medium">时间</th>
                      <th className="px-4 py-2 text-left font-medium">用户</th>
                      <th className="px-4 py-2 text-left font-medium">来源</th>
                      <th className="px-4 py-2 text-left font-medium">模型</th>
                      <th className="px-4 py-2 text-right font-medium">输入</th>
                      <th className="px-4 py-2 text-right font-medium">输出</th>
                      <th className="px-4 py-2 text-right font-medium">缓存读取</th>
                      <th className="px-4 py-2 text-right font-medium">缓存写入</th>
                      <th className="px-4 py-2 text-right font-medium">推理</th>
                      <th className="px-4 py-2 text-right font-medium">Gateway费用</th>
                      <th className="px-4 py-2 text-right font-medium">市场价</th>
                      <th className="px-4 py-2 text-right font-medium">过路费</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredLogs.map((log) => (
                      <tr
                        key={log.id}
                        className="border-b last:border-b-0 hover:bg-muted/50 transition-colors"
                      >
                        <td className="px-4 py-2 whitespace-nowrap text-muted-foreground">
                          {format(new Date(log.createdAt), "MM-dd HH:mm:ss")}
                        </td>
                        <td className="px-4 py-2 whitespace-nowrap">
                          {log.userName || log.userPhone || "-"}
                        </td>
                        <td className="px-4 py-2 whitespace-nowrap">
                          <span
                            className={
                              log.source === "chat"
                                ? "text-blue-600"
                                : "text-purple-600"
                            }
                          >
                            {SOURCE_LABELS[log.source] || log.source}
                          </span>
                        </td>
                        <td className="px-4 py-2 whitespace-nowrap text-muted-foreground max-w-[160px] truncate">
                          {log.model || "-"}
                        </td>
                        <td className="px-4 py-2 text-right tabular-nums">
                          {log.promptTokens != null
                            ? formatNumber(log.promptTokens)
                            : "-"}
                        </td>
                        <td className="px-4 py-2 text-right tabular-nums">
                          {log.completionTokens != null
                            ? formatNumber(log.completionTokens)
                            : "-"}
                        </td>
                        <td className="px-4 py-2 text-right tabular-nums">
                          {log.cacheReadTokens != null &&
                          log.cacheReadTokens > 0
                            ? formatNumber(log.cacheReadTokens)
                            : "-"}
                        </td>
                        <td className="px-4 py-2 text-right tabular-nums">
                          {log.cacheWriteTokens != null &&
                          log.cacheWriteTokens > 0
                            ? formatNumber(log.cacheWriteTokens)
                            : "-"}
                        </td>
                        <td className="px-4 py-2 text-right tabular-nums">
                          {log.reasoningTokens != null &&
                          log.reasoningTokens > 0
                            ? formatNumber(log.reasoningTokens)
                            : "-"}
                        </td>
                        <td className="px-4 py-2 text-right tabular-nums">
                          {log.gatewayCost != null && log.gatewayCost > 0
                            ? `$${log.gatewayCost.toFixed(4)}`
                            : "-"}
                        </td>
                        <td className="px-4 py-2 text-right tabular-nums text-muted-foreground">
                          {log.marketCost != null && log.marketCost > 0
                            ? `$${log.marketCost.toFixed(4)}`
                            : "-"}
                        </td>
                        <td className="px-4 py-2 text-right tabular-nums">
                          {log.gatewayCost != null && log.marketCost != null &&
                          log.gatewayCost > 0 && log.marketCost > 0
                            ? `$${(log.gatewayCost - log.marketCost).toFixed(4)}`
                            : "-"}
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
    </div>
  );
}
