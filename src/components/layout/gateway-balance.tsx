"use client";

import { useEffect, useState } from "react";

interface CreditsData {
  balance: number;
  total_used: number;
}

export function GatewayBalance() {
  const [data, setData] = useState<CreditsData | null>(null);

  useEffect(() => {
    fetch("/api/gateway-credits")
      .then((res) => (res.ok ? res.json() : null))
      .then(setData)
      .catch(() => {});
  }, []);

  if (!data) return null;

  return (
    <div className="border-t px-4 py-3 text-xs text-muted-foreground space-y-1">
      <div className="flex justify-between">
        <span>Gateway 余额</span>
        <span className="font-medium text-foreground">
          ${Number(data.balance).toFixed(2)}
        </span>
      </div>
      <div className="flex justify-between">
        <span>已消费</span>
        <span>${Number(data.total_used).toFixed(2)}</span>
      </div>
    </div>
  );
}
