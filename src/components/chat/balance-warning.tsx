"use client";

import { useEffect, useState } from "react";

type ExpiryWarning = {
  daysRemaining: number;
  endDate: string;
  planName: string;
} | null;

export function BalanceWarning() {
  const [status, setStatus] = useState<"ok" | "low" | "empty" | "loading">("loading");
  const [balance, setBalance] = useState(0);
  const [expiryWarning, setExpiryWarning] = useState<ExpiryWarning>(null);

  useEffect(() => {
    // Fetch user's org account to check balance
    fetch("/api/billing/balance-check")
      .then((r) => r.ok ? r.json() : null)
      .then((data) => {
        if (!data) { setStatus("ok"); return; }
        const total = parseFloat(data.quotaBalance || "0") + parseFloat(data.balance || "0");
        setBalance(total);
        if (total <= 0) setStatus("empty");
        else if (total < 5) setStatus("low");
        else setStatus("ok");

        if (data.expiryWarning) {
          setExpiryWarning(data.expiryWarning);
        }
      })
      .catch(() => setStatus("ok"));
  }, []);

  if (status === "loading") return null;

  // Balance warnings take priority over expiry warnings
  if (status === "empty") {
    return (
      <div className="mx-4 mt-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
        余额已用完，请联系企业管理员充值后继续使用
      </div>
    );
  }

  if (status === "low") {
    return (
      <div className="mx-4 mt-2 rounded-lg border border-yellow-200 bg-yellow-50 px-4 py-2.5 text-sm text-yellow-700">
        余额不足 (¥{balance.toFixed(2)})，请联系企业管理员及时充值
      </div>
    );
  }

  // Expiry warnings (only shown when no balance warning)
  if (expiryWarning) {
    if (expiryWarning.daysRemaining <= 0) {
      return (
        <div className="mx-4 mt-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          套餐已到期，请续费
        </div>
      );
    }

    if (expiryWarning.daysRemaining <= 3) {
      return (
        <div className="mx-4 mt-2 rounded-lg border border-orange-200 bg-orange-50 px-4 py-2.5 text-sm text-orange-700">
          套餐将在 {expiryWarning.daysRemaining} 天后到期，请及时续费
        </div>
      );
    }

    if (expiryWarning.daysRemaining <= 7) {
      return (
        <div className="mx-4 mt-2 rounded-lg border border-yellow-200 bg-yellow-50 px-4 py-2.5 text-sm text-yellow-700">
          套餐将在 {expiryWarning.daysRemaining} 天后到期
        </div>
      );
    }
  }

  return null;
}
