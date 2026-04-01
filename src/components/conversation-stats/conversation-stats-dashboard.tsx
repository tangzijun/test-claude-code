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
import { MessageBubble } from "@/components/chat/message-bubble";

interface ConversationRow {
  id: string;
  title: string | null;
  model: string | null;
  skillName: string | null;
  userName: string | null;
  userPhone: string | null;
  createdAt: string;
  inputChars: number;
  outputChars: number;
  messageCount: number;
  fileCount: number;
  fileChars: number;
  promptTokens: number;
  completionTokens: number;
  cost: number;
}

interface Summary {
  totalConversations: number;
  totalMessages: number;
  totalInputChars: number;
  totalOutputChars: number;
  totalFiles: number;
  totalFileChars: number;
  totalPromptTokens: number;
  totalCompletionTokens: number;
  totalCost: number;
}

interface StatsData {
  summary: Summary;
  conversations: ConversationRow[];
}

interface MessageRow {
  id: string;
  role: string;
  content: string;
  createdAt: string;
}

interface AttachmentRow {
  id: string;
  fileName: string;
  mediaType: string;
  textCharCount: number | null;
  createdAt: string;
}

interface UsageLogRow {
  id: string;
  messageId: string | null;
  model: string | null;
  promptTokens: number | null;
  completionTokens: number | null;
  cacheReadTokens: number | null;
  cacheWriteTokens: number | null;
  reasoningTokens: number | null;
  gatewayCost: number | null;
  createdAt: string;
}

interface InputSnapshotRow {
  id: string;
  userMessageId: string | null;
  userMessageContent: string | null;
  model: string | null;
  systemPrompt: string;
  inputMessages: unknown;
  createdAt: string;
}

type QuickRange = "today" | "7days" | "30days";

function formatDate(d: Date) {
  return format(d, "yyyy-MM-dd");
}

function formatNumber(n: number) {
  return n.toLocaleString("zh-CN");
}

function formatJson(value: unknown) {
  return JSON.stringify(value, null, 2);
}

export function ConversationStatsDashboard() {
  const today = formatDate(new Date());
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [data, setData] = useState<StatsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeRange, setActiveRange] = useState<QuickRange>("today");

  // Dialog state
  const [selectedConversation, setSelectedConversation] =
    useState<ConversationRow | null>(null);
  const [dialogMessages, setDialogMessages] = useState<MessageRow[]>([]);
  const [dialogAttachments, setDialogAttachments] = useState<AttachmentRow[]>([]);
  const [dialogUsageLogs, setDialogUsageLogs] = useState<UsageLogRow[]>([]);
  const [dialogInputSnapshots, setDialogInputSnapshots] = useState<InputSnapshotRow[]>([]);
  const [dialogLoading, setDialogLoading] = useState(false);

  const fetchStats = useCallback(async (fromDate: string, toDate: string) => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/conversation-stats?from=${fromDate}&to=${toDate}`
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

  const openConversation = async (row: ConversationRow) => {
    setSelectedConversation(row);
    setDialogMessages([]);
    setDialogAttachments([]);
    setDialogUsageLogs([]);
    setDialogInputSnapshots([]);
    setDialogLoading(true);
    try {
      const res = await fetch(`/api/conversation-stats/${row.id}`);
      if (res.ok) {
        const json = await res.json();
        setDialogMessages(json.messages);
        setDialogAttachments(json.attachments ?? []);
        setDialogUsageLogs(json.usageLogs ?? []);
        setDialogInputSnapshots(json.inputSnapshots ?? []);
      }
    } finally {
      setDialogLoading(false);
    }
  };

  const summaryCards = data
    ? [
        {
          title: "对话总数",
          value: formatNumber(data.summary.totalConversations),
        },
        {
          title: "消息总数",
          value: formatNumber(data.summary.totalMessages),
        },
        {
          title: "输入文字总数",
          value: formatNumber(data.summary.totalInputChars),
        },
        {
          title: "输出文字总数",
          value: formatNumber(data.summary.totalOutputChars),
        },
        {
          title: "文件总数",
          value: formatNumber(data.summary.totalFiles),
        },
        {
          title: "文件字数总数",
          value: formatNumber(data.summary.totalFileChars),
        },
        {
          title: "输入 Tokens",
          value: formatNumber(data.summary.totalPromptTokens),
        },
        {
          title: "输出 Tokens",
          value: formatNumber(data.summary.totalCompletionTokens),
        },
        {
          title: "费用 (USD)",
          value: `$${data.summary.totalCost.toFixed(4)}`,
        },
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

          {/* Conversation detail table */}
          {data.conversations.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              所选日期范围内暂无对话数据。
            </p>
          ) : (
            <div className="rounded-md border">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/50">
                      <th className="px-4 py-2 text-left font-medium">用户</th>
                      <th className="px-4 py-2 text-left font-medium">
                        对话标题
                      </th>
                      <th className="px-4 py-2 text-left font-medium">Skill</th>
                      <th className="px-4 py-2 text-left font-medium">模型</th>
                      <th className="px-4 py-2 text-right font-medium">
                        消息数
                      </th>
                      <th className="px-4 py-2 text-right font-medium">
                        输入字数
                      </th>
                      <th className="px-4 py-2 text-right font-medium">
                        输出字数
                      </th>
                      <th className="px-4 py-2 text-right font-medium">
                        文件数
                      </th>
                      <th className="px-4 py-2 text-right font-medium">
                        文件字数
                      </th>
                      <th className="px-4 py-2 text-right font-medium">
                        输入Tokens
                      </th>
                      <th className="px-4 py-2 text-right font-medium">
                        输出Tokens
                      </th>
                      <th className="px-4 py-2 text-right font-medium">
                        费用
                      </th>
                      <th className="px-4 py-2 text-left font-medium">
                        创建时间
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.conversations.map((row) => (
                      <tr
                        key={row.id}
                        className="border-b last:border-b-0 cursor-pointer hover:bg-muted/50 transition-colors"
                        onClick={() => openConversation(row)}
                      >
                        <td className="px-4 py-2 whitespace-nowrap">
                          {row.userName || row.userPhone || "-"}
                        </td>
                        <td className="px-4 py-2 max-w-[200px] truncate">
                          {row.title || "未命名对话"}
                        </td>
                        <td className="px-4 py-2 max-w-[120px] truncate text-muted-foreground">
                          {row.skillName || "-"}
                        </td>
                        <td className="px-4 py-2 whitespace-nowrap text-muted-foreground">
                          {row.model || "-"}
                        </td>
                        <td className="px-4 py-2 text-right tabular-nums">
                          {formatNumber(row.messageCount)}
                        </td>
                        <td className="px-4 py-2 text-right tabular-nums">
                          {formatNumber(row.inputChars)}
                        </td>
                        <td className="px-4 py-2 text-right tabular-nums">
                          {formatNumber(row.outputChars)}
                        </td>
                        <td className="px-4 py-2 text-right tabular-nums">
                          {formatNumber(row.fileCount)}
                        </td>
                        <td className="px-4 py-2 text-right tabular-nums">
                          {formatNumber(row.fileChars)}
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
                        <td className="px-4 py-2 whitespace-nowrap text-muted-foreground">
                          {format(new Date(row.createdAt), "yyyy-MM-dd HH:mm")}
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

      {/* Conversation detail dialog */}
      <Dialog
        open={!!selectedConversation}
        onOpenChange={(open) => {
          if (!open) setSelectedConversation(null);
        }}
      >
        <DialogContent className="sm:max-w-3xl max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>
              {selectedConversation?.title || "未命名对话"}
            </DialogTitle>
            <DialogDescription>
              {selectedConversation && (
                <>
                  {selectedConversation.userName ||
                    selectedConversation.userPhone ||
                    "未知用户"}{" "}
                  {selectedConversation.skillName && `· ${selectedConversation.skillName} `}
                  · {selectedConversation.model || "未知模型"} ·{" "}
                  {format(
                    new Date(selectedConversation.createdAt),
                    "yyyy-MM-dd HH:mm"
                  )}{" "}
                  · 输入 {formatNumber(selectedConversation.inputChars)} 字 /
                  输出 {formatNumber(selectedConversation.outputChars)} 字 /
                  文件 {formatNumber(selectedConversation.fileCount)} 个 ({formatNumber(selectedConversation.fileChars)} 字) ·
                  Tokens {formatNumber(selectedConversation.promptTokens)} / {formatNumber(selectedConversation.completionTokens)}
                  {selectedConversation.cost > 0 && ` · $${selectedConversation.cost.toFixed(4)}`}
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto -mx-6 px-6 space-y-4">
            {dialogLoading ? (
              <p className="text-muted-foreground text-sm py-8 text-center">
                加载中...
              </p>
            ) : (
              <>
                {/* File stats */}
                {dialogAttachments.length > 0 && (
                  <div className="rounded-md border">
                    <div className="px-4 py-2 bg-muted/50 text-sm font-medium">
                      文件 ({dialogAttachments.length})
                    </div>
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b bg-muted/30">
                          <th className="px-4 py-1.5 text-left font-medium">文件名</th>
                          <th className="px-4 py-1.5 text-left font-medium">类型</th>
                          <th className="px-4 py-1.5 text-right font-medium">文字数</th>
                          <th className="px-4 py-1.5 text-left font-medium">时间</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dialogAttachments.map((att) => (
                          <tr key={att.id} className="border-b last:border-b-0">
                            <td className="px-4 py-1.5 max-w-[200px] truncate">{att.fileName}</td>
                            <td className="px-4 py-1.5 text-muted-foreground whitespace-nowrap">{att.mediaType.split("/").pop()}</td>
                            <td className="px-4 py-1.5 text-right tabular-nums">
                              {att.textCharCount != null ? formatNumber(att.textCharCount) : "-"}
                            </td>
                            <td className="px-4 py-1.5 text-muted-foreground whitespace-nowrap">
                              {format(new Date(att.createdAt), "MM-dd HH:mm")}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Usage logs */}
                {dialogUsageLogs.length > 0 && (
                  <div className="rounded-md border">
                    <div className="px-4 py-2 bg-muted/50 text-sm font-medium">
                      费用明细 ({dialogUsageLogs.length} 次调用，合计 $
                      {dialogUsageLogs.reduce((sum, l) => sum + (l.gatewayCost ?? 0), 0).toFixed(4)}
                      )
                    </div>
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b bg-muted/30">
                          <th className="px-4 py-1.5 text-left font-medium">模型</th>
                          <th className="px-4 py-1.5 text-right font-medium">输入</th>
                          <th className="px-4 py-1.5 text-right font-medium">输出</th>
                          <th className="px-4 py-1.5 text-right font-medium">缓存读取</th>
                          <th className="px-4 py-1.5 text-right font-medium">推理</th>
                          <th className="px-4 py-1.5 text-right font-medium">费用</th>
                          <th className="px-4 py-1.5 text-left font-medium">时间</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dialogUsageLogs.map((log) => (
                          <tr key={log.id} className="border-b last:border-b-0">
                            <td className="px-4 py-1.5 whitespace-nowrap text-muted-foreground">
                              {log.model || "-"}
                            </td>
                            <td className="px-4 py-1.5 text-right tabular-nums">
                              {log.promptTokens != null ? formatNumber(log.promptTokens) : "-"}
                            </td>
                            <td className="px-4 py-1.5 text-right tabular-nums">
                              {log.completionTokens != null ? formatNumber(log.completionTokens) : "-"}
                            </td>
                            <td className="px-4 py-1.5 text-right tabular-nums">
                              {log.cacheReadTokens != null && log.cacheReadTokens > 0
                                ? formatNumber(log.cacheReadTokens)
                                : "-"}
                            </td>
                            <td className="px-4 py-1.5 text-right tabular-nums">
                              {log.reasoningTokens != null && log.reasoningTokens > 0
                                ? formatNumber(log.reasoningTokens)
                                : "-"}
                            </td>
                            <td className="px-4 py-1.5 text-right tabular-nums">
                              {log.gatewayCost != null && log.gatewayCost > 0
                                ? `$${log.gatewayCost.toFixed(4)}`
                                : "-"}
                            </td>
                            <td className="px-4 py-1.5 text-muted-foreground whitespace-nowrap">
                              {format(new Date(log.createdAt), "MM-dd HH:mm:ss")}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Input snapshots */}
                <div className="rounded-md border">
                  <div className="px-4 py-2 bg-muted/50 text-sm font-medium">
                    原始输入快照 ({dialogInputSnapshots.length})
                  </div>
                  {dialogInputSnapshots.length === 0 ? (
                    <p className="px-4 py-3 text-sm text-muted-foreground">
                      该对话暂无原始输入快照记录。
                    </p>
                  ) : (
                    <div className="divide-y">
                      {dialogInputSnapshots.map((snapshot, index) => (
                        <details key={snapshot.id} className="group" open={index === dialogInputSnapshots.length - 1}>
                          <summary className="cursor-pointer list-none px-4 py-3 hover:bg-muted/30">
                            <div className="flex flex-col gap-1 pr-6">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                                <span className="font-medium">第 {index + 1} 轮</span>
                                <span className="text-muted-foreground">
                                  {format(new Date(snapshot.createdAt), "MM-dd HH:mm:ss")}
                                </span>
                                <span className="text-muted-foreground">
                                  {snapshot.model || "未知模型"}
                                </span>
                              </div>
                              <p className="text-sm text-muted-foreground line-clamp-2">
                                {snapshot.userMessageContent || "未关联到用户消息内容"}
                              </p>
                            </div>
                          </summary>
                          <div className="space-y-3 border-t bg-muted/20 px-4 py-3">
                            <div>
                              <div className="mb-1 text-xs font-medium text-muted-foreground">
                                System Prompt
                              </div>
                              <pre className="max-h-60 overflow-auto rounded-md bg-background p-3 text-xs whitespace-pre-wrap break-words">
                                {snapshot.systemPrompt || "(empty)"}
                              </pre>
                            </div>
                            <div>
                              <div className="mb-1 text-xs font-medium text-muted-foreground">
                                Messages JSON
                              </div>
                              <pre className="max-h-80 overflow-auto rounded-md bg-background p-3 text-xs whitespace-pre-wrap break-words">
                                {formatJson(snapshot.inputMessages)}
                              </pre>
                            </div>
                          </div>
                        </details>
                      ))}
                    </div>
                  )}
                </div>

                {/* Messages */}
                {dialogMessages.length === 0 ? (
                  <p className="text-muted-foreground text-sm py-8 text-center">
                    暂无消息记录。
                  </p>
                ) : (
                  dialogMessages.map((msg) => (
                    <MessageBubble
                      key={msg.id}
                      role={msg.role as "user" | "assistant"}
                      content={msg.content}
                    />
                  ))
                )}
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
