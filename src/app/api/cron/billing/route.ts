import { NextRequest, NextResponse } from "next/server";
import { resetExpiredQuotas } from "@/lib/billing/quota-reset";
import { expireSubscriptions } from "@/lib/billing/subscription-expiry";

/**
 * Cron endpoint for billing maintenance tasks.
 * Should be called daily (e.g. via external cron service).
 * Protected by a secret token in the Authorization header.
 */
export async function POST(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [expiredCount, resetCount] = await Promise.all([
      expireSubscriptions(),
      resetExpiredQuotas(),
    ]);

    return NextResponse.json({
      ok: true,
      expiredSubscriptions: expiredCount,
      resetQuotas: resetCount,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[cron/billing] Error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
