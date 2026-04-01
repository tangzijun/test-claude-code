"use client";

import { useEffect, useState, useCallback } from "react";
import { format, subDays } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface DailyRecord {
  date: string;
  activeUsers: number;
  newUsers: number;
  newOrgs: number;
  conversations: number;
  fileUploads: number;
  skillsCreated: number;
}

interface Summary {
  totalUsers: number;
  totalOrgs: number;
  activeUsers: number;
  newUsers: number;
  newOrgs: number;
  conversations: number;
  fileUploads: number;
  skillsCreated: number;
}

interface StatsData {
  summary: Summary;
  daily: DailyRecord[];
}

type QuickRange = "today" | "7days" | "30days";

function formatDate(d: Date) {
  return format(d, "yyyy-MM-dd");
}

export function UsageStatsDashboard() {
  const today = formatDate(new Date());
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [data, setData] = useState<StatsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeRange, setActiveRange] = useState<QuickRange>("today");

  const fetchStats = useCallback(async (fromDate: string, toDate: string) => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/usage-stats?from=${fromDate}&to=${toDate}`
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
        { title: "用户总数", value: data.summary.totalUsers },
        { title: "团队总数", value: data.summary.totalOrgs },
        { title: "活跃用户", value: data.summary.activeUsers },
        { title: "新增用户", value: data.summary.newUsers },
        { title: "新增团队", value: data.summary.newOrgs },
        { title: "对话数", value: data.summary.conversations },
        { title: "文件上传", value: data.summary.fileUploads },
        { title: "Agent 创建", value: data.summary.skillsCreated },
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

          {/* Daily detail table */}
          {data.daily.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              所选日期范围内暂无数据。
            </p>
          ) : (
            <div className="rounded-md border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="px-4 py-2 text-left font-medium">日期</th>
                    <th className="px-4 py-2 text-right font-medium">
                      活跃用户
                    </th>
                    <th className="px-4 py-2 text-right font-medium">
                      新增用户
                    </th>
                    <th className="px-4 py-2 text-right font-medium">
                      新增团队
                    </th>
                    <th className="px-4 py-2 text-right font-medium">
                      对话数
                    </th>
                    <th className="px-4 py-2 text-right font-medium">
                      文件上传
                    </th>
                    <th className="px-4 py-2 text-right font-medium">
                      Agent 创建
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.daily.map((row) => (
                    <tr key={row.date} className="border-b last:border-b-0">
                      <td className="px-4 py-2">{row.date}</td>
                      <td className="px-4 py-2 text-right tabular-nums">
                        {row.activeUsers}
                      </td>
                      <td className="px-4 py-2 text-right tabular-nums">
                        {row.newUsers}
                      </td>
                      <td className="px-4 py-2 text-right tabular-nums">
                        {row.newOrgs}
                      </td>
                      <td className="px-4 py-2 text-right tabular-nums">
                        {row.conversations}
                      </td>
                      <td className="px-4 py-2 text-right tabular-nums">
                        {row.fileUploads}
                      </td>
                      <td className="px-4 py-2 text-right tabular-nums">
                        {row.skillsCreated}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
