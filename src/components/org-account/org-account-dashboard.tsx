"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { format } from "date-fns";
import { useRouter, useSearchParams } from "next/navigation";
import { ALLOWED_RECHARGE_AMOUNTS } from "@/lib/billing/recharge-constants";

interface Subscription {
  planId: string;
  planName: string;
  cycle: string;
  startDate: string;
  endDate: string;
  monthlyQuota: number;
  status: string;
}

interface PlanOption {
  id: string;
  name: string;
  description: string | null;
  monthlyPrice: string;
  yearlyPrice: string;
  monthlyQuota: string;
  status: string;
}

interface AccountData {
  balance: number;
  quotaBalance: number;
  quotaResetAt: string | null;
  subscription: Subscription | null;
  plans: PlanOption[];
}

interface Transaction {
  id: string;
  type: string;
  amount: string;
  balanceAfter: string;
  quotaBalanceAfter: string | null;
  description: string;
  createdAt: string;
}

interface TransactionsData {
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

export function OrgAccountDashboard({ orgId }: { orgId: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [account, setAccount] = useState<AccountData | null>(null);
  const [transactions, setTransactions] = useState<TransactionsData | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [creatingAmount, setCreatingAmount] = useState<number | null>(null);
  const [creatingSubscriptionKey, setCreatingSubscriptionKey] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const rechargeOrderId = searchParams.get("rechargeOrderId");
  const subscriptionOrderId = searchParams.get("subscriptionOrderId");

  const fetchData = useEffectEvent(async () => {
    const [accountRes, txRes] = await Promise.all([
      fetch(`/api/orgs/${orgId}/account`, { cache: "no-store" }),
      fetch(`/api/orgs/${orgId}/transactions?pageSize=10`, { cache: "no-store" }),
    ]);
    if (accountRes.ok) {
      setAccount(await accountRes.json());
    }
    if (txRes.ok) {
      setTransactions(await txRes.json());
    }
  });

  useEffect(() => {
    async function load() {
      try {
        await fetchData();
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [orgId]);

  useEffect(() => {
    if (!rechargeOrderId) return;

    let active = true;
    let attempts = 0;
    setStatusMessage("支付处理中，正在确认到账结果...");
    setErrorMessage(null);

    const poll = async () => {
      try {
        const res = await fetch(`/api/billing/recharge-orders/${rechargeOrderId}`, {
          cache: "no-store",
        });
        if (!res.ok) {
          throw new Error("查询支付状态失败");
        }
        const data = await res.json();
        if (!active) return;

        if (data.status === "paid") {
          await fetchData();
          setStatusMessage("充值成功，余额已更新。");
          router.replace(`/console/${orgId}/org-account`);
          return;
        }

        if (data.status === "failed" || data.status === "cancelled") {
          setStatusMessage(null);
          setErrorMessage("支付未完成，请重试。");
          router.replace(`/console/${orgId}/org-account`);
          return;
        }
      } catch (error) {
        if (!active) return;
        console.error("[org-account] Failed to poll recharge status:", error);
      }

      attempts += 1;
      if (attempts >= 10) {
        setStatusMessage("支付结果仍在同步，请稍后刷新页面确认。");
        return;
      }

      window.setTimeout(poll, 2000);
    };

    void poll();

    return () => {
      active = false;
    };
  }, [rechargeOrderId, router, orgId]);

  useEffect(() => {
    if (!subscriptionOrderId) return;

    let active = true;
    let attempts = 0;
    setStatusMessage("套餐支付处理中，正在确认开通结果...");
    setErrorMessage(null);

    const poll = async () => {
      try {
        const res = await fetch(
          `/api/billing/subscription-orders/${subscriptionOrderId}`,
          {
            cache: "no-store",
          }
        );
        if (!res.ok) {
          throw new Error("查询套餐支付状态失败");
        }
        const data = await res.json();
        if (!active) return;

        if (data.status === "paid") {
          await fetchData();
          setStatusMessage("套餐开通成功，企业账户已更新。");
          router.replace(`/console/${orgId}/org-account`);
          return;
        }

        if (data.status === "failed" || data.status === "cancelled") {
          setStatusMessage(null);
          setErrorMessage("套餐支付未完成，请重试。");
          router.replace(`/console/${orgId}/org-account`);
          return;
        }
      } catch (error) {
        if (!active) return;
        console.error(
          "[org-account] Failed to poll subscription status:",
          error
        );
      }

      attempts += 1;
      if (attempts >= 10) {
        setStatusMessage("套餐支付结果仍在同步，请稍后刷新页面确认。");
        return;
      }

      window.setTimeout(poll, 2000);
    };

    void poll();

    return () => {
      active = false;
    };
  }, [subscriptionOrderId, router, orgId]);

  async function handleRecharge(amount: number) {
    setCreatingAmount(amount);
    setStatusMessage(null);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/billing/recharge-orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ amount }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.paymentUrl) {
        throw new Error(data?.error || "创建支付订单失败");
      }

      window.location.href = data.paymentUrl;
    } catch (error) {
      console.error("[org-account] Failed to create recharge order:", error);
      setErrorMessage(
        error instanceof Error ? error.message : "创建支付订单失败，请稍后重试"
      );
    } finally {
      setCreatingAmount(null);
    }
  }

  async function handleSubscriptionPurchase(plan: PlanOption, cycle: "monthly" | "yearly") {
    const isSwitching = !!account?.subscription;
    const cycleLabel = cycle === "yearly" ? "年付" : "月付";

    if (isSwitching) {
      const confirmed = window.confirm(
        `确认切换到「${plan.name} ${cycleLabel}」吗？当前套餐会立即结束，剩余时长将按规则折算返还到企业余额。`
      );
      if (!confirmed) {
        return;
      }
    }

    const key = `${plan.id}:${cycle}`;
    setCreatingSubscriptionKey(key);
    setStatusMessage(null);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/billing/subscription-orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ planId: plan.id, cycle }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.paymentUrl) {
        throw new Error(data?.error || "创建套餐支付订单失败");
      }

      window.location.href = data.paymentUrl;
    } catch (error) {
      console.error("[org-account] Failed to create subscription order:", error);
      setErrorMessage(
        error instanceof Error ? error.message : "创建套餐支付订单失败，请稍后重试"
      );
    } finally {
      setCreatingSubscriptionKey(null);
    }
  }

  if (loading) {
    return <p className="text-muted-foreground">加载中...</p>;
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-2">
        {/* 套餐信息 */}
        <div className="rounded-lg border p-6">
          <h3 className="mb-4 text-lg font-semibold">套餐信息</h3>
          {account?.subscription ? (
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-muted-foreground">套餐</span>
                <span className="font-medium">
                  {account.subscription.planName}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">周期</span>
                <span>
                  {account.subscription.cycle === "yearly" ? "年付" : "月付"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">到期时间</span>
                <span>
                  {format(
                    new Date(account.subscription.endDate),
                    "yyyy-MM-dd"
                  )}
                </span>
              </div>
              <div className="space-y-1">
                {(() => {
                  const quota = parseFloat(String(account.subscription.monthlyQuota));
                  const remaining = parseFloat(String(account.quotaBalance));
                  const used = quota - remaining;
                  return (
                    <>
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">额度使用</span>
                        <span>
                          ¥{used.toFixed(4)} / ¥{quota.toFixed(4)}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-muted">
                        <div
                          className="h-2 rounded-full bg-primary"
                          style={{
                            width: `${Math.min(100, quota > 0 ? (used / quota) * 100 : 0)}%`,
                          }}
                        />
                      </div>
                    </>
                  );
                })()}
              </div>
            </div>
          ) : (
            <p className="text-muted-foreground">暂未订阅套餐</p>
          )}
        </div>

        {/* 充值余额 */}
        <div className="rounded-lg border p-6">
          <h3 className="mb-4 text-lg font-semibold">充值余额</h3>
          <p className="text-3xl font-bold">
            ¥{parseFloat(String(account?.balance ?? "0")).toFixed(4)}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            套餐剩余额度: ¥{parseFloat(String(account?.quotaBalance ?? "0")).toFixed(4)}
          </p>
          <div className="mt-6 space-y-3">
            <p className="text-sm font-medium">支付宝充值</p>
            <div className="grid grid-cols-2 gap-3">
              {ALLOWED_RECHARGE_AMOUNTS.map((amount) => (
                <button
                  key={amount}
                  type="button"
                  onClick={() => void handleRecharge(amount)}
                  disabled={creatingAmount !== null}
                  className="rounded-lg border bg-white px-4 py-3 text-left transition-colors hover:border-blue-300 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span className="block text-sm text-muted-foreground">充值金额</span>
                  <span className="mt-1 block text-lg font-semibold">¥{amount}</span>
                </button>
              ))}
            </div>
            {creatingAmount !== null && (
              <p className="text-sm text-muted-foreground">
                正在创建 ¥{creatingAmount} 的支付订单...
              </p>
            )}
            {statusMessage && (
              <p className="text-sm text-emerald-700">{statusMessage}</p>
            )}
            {errorMessage && (
              <p className="text-sm text-red-600">{errorMessage}</p>
            )}
          </div>
        </div>
      </div>

      <div className="rounded-lg border p-6">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold">套餐开通</h3>
          <span className="text-sm text-muted-foreground">
            支持支付宝网页支付
          </span>
        </div>

        {account?.plans?.length ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {account.plans.map((plan) => {
              const isCurrentPlan = account.subscription?.planId === plan.id;

              return (
                <div
                  key={plan.id}
                  className={`rounded-xl border p-5 ${
                    isCurrentPlan ? "border-blue-300 bg-blue-50/60" : "bg-white"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h4 className="text-base font-semibold">{plan.name}</h4>
                      {plan.description ? (
                        <p className="mt-1 text-sm text-muted-foreground">
                          {plan.description}
                        </p>
                      ) : null}
                    </div>
                    {isCurrentPlan ? (
                      <span className="rounded-full bg-blue-100 px-2.5 py-1 text-xs font-medium text-blue-700">
                        当前套餐
                      </span>
                    ) : null}
                  </div>

                  <div className="mt-4 space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">月付价格</span>
                      <span className="font-medium">
                        ¥{Number(plan.monthlyPrice).toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">年付价格</span>
                      <span className="font-medium">
                        ¥{Number(plan.yearlyPrice).toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">月额度</span>
                      <span className="font-medium">
                        ¥{Number(plan.monthlyQuota).toFixed(4)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-3">
                    {(["monthly", "yearly"] as const).map((cycle) => {
                      const cycleLabel = cycle === "yearly" ? "年付" : "月付";
                      const buttonKey = `${plan.id}:${cycle}`;
                      const isCreating = creatingSubscriptionKey === buttonKey;
                      const isCurrentCycle =
                        isCurrentPlan && account.subscription?.cycle === cycle;

                      return (
                        <button
                          key={cycle}
                          type="button"
                          onClick={() => void handleSubscriptionPurchase(plan, cycle)}
                          disabled={creatingSubscriptionKey !== null}
                          className="rounded-lg border bg-white px-4 py-3 text-left transition-colors hover:border-blue-300 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          <span className="block text-sm text-muted-foreground">
                            {isCurrentCycle ? "重新购买" : `支付宝${cycleLabel}`}
                          </span>
                          <span className="mt-1 block text-base font-semibold">
                            ¥
                            {Number(
                              cycle === "yearly" ? plan.yearlyPrice : plan.monthlyPrice
                            ).toFixed(2)}
                          </span>
                          {isCreating ? (
                            <span className="mt-1 block text-xs text-muted-foreground">
                              正在创建订单...
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-muted-foreground">暂无可开通套餐</p>
        )}
      </div>

      {/* 近期交易 */}
      <div>
        <h3 className="mb-4 text-lg font-semibold">近期交易</h3>
        {transactions?.list.length ? (
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="px-4 py-3 text-left font-medium">时间</th>
                  <th className="px-4 py-3 text-left font-medium">类型</th>
                  <th className="px-4 py-3 text-right font-medium">金额</th>
                  <th className="px-4 py-3 text-right font-medium">套餐余额</th>
                  <th className="px-4 py-3 text-right font-medium">充值余额</th>
                  <th className="px-4 py-3 text-left font-medium">说明</th>
                </tr>
              </thead>
              <tbody>
                {transactions.list.map((tx) => (
                  <tr key={tx.id} className="border-b last:border-b-0">
                    <td className="px-4 py-3">
                      {format(new Date(tx.createdAt), "MM-dd HH:mm")}
                    </td>
                    <td className="px-4 py-3">
                      {typeLabels[tx.type] ?? tx.type}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-medium ${
                        parseFloat(tx.amount) >= 0 ? "text-green-600" : "text-red-600"
                      }`}
                    >
                      {parseFloat(tx.amount) >= 0 ? "+" : ""}
                      {parseFloat(tx.amount).toFixed(4)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {tx.quotaBalanceAfter != null ? `¥${parseFloat(tx.quotaBalanceAfter).toFixed(4)}` : "-"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      ¥{parseFloat(tx.balanceAfter).toFixed(4)}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {tx.description}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-muted-foreground">暂无交易记录</p>
        )}
      </div>
    </div>
  );
}
