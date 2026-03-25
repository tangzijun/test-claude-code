"use client";

import { useEffect, useState, useCallback } from "react";
import { format } from "date-fns";

interface Org {
  id: string;
  name: string;
}

interface Transaction {
  id: string;
  orgId: string;
  type: string;
  amount: string;
  balanceBefore: string;
  balanceAfter: string;
  description: string | null;
  operatorUserId: string | null;
  createdAt: string;
  orgName: string | null;
}

interface TransactionsResponse {
  list: Transaction[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

const typeLabels: Record<string, string> = {
  subscribe: "订阅",
  renew: "续费",
  recharge: "充值",
  consume: "消费",
  refund: "退款",
  system: "系统调整",
};

function formatAmount(amount: string) {
  const num = parseFloat(amount);
  const formatted = Math.abs(num).toFixed(2);
  if (num > 0) {
    return <span className="text-green-600">+{formatted}</span>;
  } else if (num < 0) {
    return <span className="text-red-600">-{formatted}</span>;
  }
  return <span>{formatted}</span>;
}

export function TransactionHistory() {
  const [orgList, setOrgList] = useState<Org[]>([]);
  const [selectedOrgId, setSelectedOrgId] = useState("");
  const [data, setData] = useState<TransactionsResponse | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/orgs")
      .then((res) => res.json())
      .then((res) => {
        if (Array.isArray(res)) {
          setOrgList(res);
        } else if (res.list) {
          setOrgList(res.list);
        }
      })
      .catch(() => {});
  }, []);

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("pageSize", "20");
      if (selectedOrgId) {
        params.set("orgId", selectedOrgId);
      }
      const res = await fetch(`/api/admin/transactions?${params.toString()}`);
      const json = await res.json();
      setData(json);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [page, selectedOrgId]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  const handleOrgChange = (orgId: string) => {
    setSelectedOrgId(orgId);
    setPage(1);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <select
          className="rounded-md border bg-background px-3 py-2 text-sm"
          value={selectedOrgId}
          onChange={(e) => handleOrgChange(e.target.value)}
        >
          <option value="">全部企业</option>
          {orgList.map((org) => (
            <option key={org.id} value={org.id}>
              {org.name}
            </option>
          ))}
        </select>
      </div>

      <div className="rounded-md border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/50">
              <th className="px-4 py-2 text-left font-medium">时间</th>
              <th className="px-4 py-2 text-left font-medium">企业</th>
              <th className="px-4 py-2 text-left font-medium">类型</th>
              <th className="px-4 py-2 text-right font-medium">金额</th>
              <th className="px-4 py-2 text-right font-medium">变动前余额</th>
              <th className="px-4 py-2 text-right font-medium">变动后余额</th>
              <th className="px-4 py-2 text-left font-medium">操作人</th>
              <th className="px-4 py-2 text-left font-medium">说明</th>
            </tr>
          </thead>
          <tbody>
            {loading && !data ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">
                  加载中...
                </td>
              </tr>
            ) : !data?.list?.length ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">
                  暂无交易记录
                </td>
              </tr>
            ) : (
              data.list.map((tx) => (
                <tr key={tx.id} className="border-b">
                  <td className="px-4 py-2 whitespace-nowrap">
                    {format(new Date(tx.createdAt), "yyyy-MM-dd HH:mm")}
                  </td>
                  <td className="px-4 py-2">{tx.orgName || "-"}</td>
                  <td className="px-4 py-2">{typeLabels[tx.type] || tx.type}</td>
                  <td className="px-4 py-2 text-right">{formatAmount(tx.amount)}</td>
                  <td className="px-4 py-2 text-right">
                    {parseFloat(tx.balanceBefore).toFixed(2)}
                  </td>
                  <td className="px-4 py-2 text-right">
                    {parseFloat(tx.balanceAfter).toFixed(2)}
                  </td>
                  <td className="px-4 py-2">{tx.operatorUserId || "-"}</td>
                  <td className="px-4 py-2">{tx.description || "-"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {data && data.totalPages > 0 && (
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">
            共 {data.total} 条，第 {data.page}/{data.totalPages} 页
          </span>
          <div className="flex items-center gap-2">
            <button
              className="rounded-md border px-3 py-1 text-sm disabled:opacity-50"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              上一页
            </button>
            <button
              className="rounded-md border px-3 py-1 text-sm disabled:opacity-50"
              disabled={page >= (data?.totalPages ?? 1)}
              onClick={() => setPage((p) => p + 1)}
            >
              下一页
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
