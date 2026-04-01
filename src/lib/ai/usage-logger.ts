import { db } from "@/lib/db";
import { aiUsageLogs } from "@/lib/db/schema";
import { deductCost } from "@/lib/billing/service";

type GatewayMeta = { generationId?: string; cost?: string; marketCost?: string };

export type { GatewayMeta };

export async function logGatewayUsage(params: {
  userId: string;
  orgId?: string | null;
  source: "chat" | "skill-generate";
  messageId?: string | null;
  conversationId?: string | null;
  model: string;
  tokenUsage: {
    inputTokens?: number | null;
    outputTokens?: number | null;
    inputTokenDetails?: {
      cacheReadTokens?: number | null;
      cacheWriteTokens?: number | null;
    } | null;
    outputTokenDetails?: {
      reasoningTokens?: number | null;
    } | null;
  } | null;
  totalGatewayCost: number;
  totalMarketCost: number;
  lastGenerationId: string | null;
}): Promise<void> {
  try {
    const t = params.tokenUsage;
    await db.insert(aiUsageLogs).values({
      userId: params.userId,
      orgId: params.orgId ?? null,
      source: params.source,
      messageId: params.messageId ?? null,
      conversationId: params.conversationId ?? null,
      model: params.model,
      promptTokens: t?.inputTokens ?? null,
      completionTokens: t?.outputTokens ?? null,
      cacheReadTokens: t?.inputTokenDetails?.cacheReadTokens ?? null,
      cacheWriteTokens: t?.inputTokenDetails?.cacheWriteTokens ?? null,
      reasoningTokens: t?.outputTokenDetails?.reasoningTokens ?? null,
      generationId: params.lastGenerationId,
      gatewayCost: params.totalGatewayCost ? String(params.totalGatewayCost) : null,
      marketCost: params.totalMarketCost ? String(params.totalMarketCost) : null,
    });
    // Deduct cost from org balance
    if (params.orgId && params.totalGatewayCost > 0) {
      try {
        await deductCost({
          orgId: params.orgId,
          cost: params.totalGatewayCost,
          userId: params.userId,
          description: `${params.source === "chat" ? "AI对话" : "AI技能生成"}: ${params.model}`,
        });
      } catch (err) {
        console.error("[usage-logger] Failed to deduct cost:", err);
      }
    }
  } catch (err) {
    console.error("[usage-logger] Failed to log Gateway usage:", err);
  }
}
