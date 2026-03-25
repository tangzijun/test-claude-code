# AI Usage Tracking Refactor — Design Spec

## Problem

Current AI usage tracking is inaccurate:

1. Token usage is self-recorded via `onFinish` callback, which can be lost if the stream is interrupted
2. Cost is calculated locally using a maintained pricing table (`FALLBACK_PRICING`) and Gateway cache, which may diverge from actual Gateway billing
3. Date filtering in `/api/user-usage` is based on `conversations.createdAt` instead of `messages.createdAt`, causing cross-month conversations to be mis-attributed

## Solution

Use Vercel AI Gateway as the authoritative source for cost data. The Gateway returns `generationId`, `cost`, and `marketCost` in `providerMetadata` on every `streamText` response. Store these directly instead of computing costs locally.

## Design

### 1. Data Layer — Schema Changes

**`messages` table in `src/lib/db/schema.ts`:**

Add 3 new columns:

| Column | Type | Description |
|--------|------|-------------|
| `generationId` | `VARCHAR(64)`, nullable | Gateway generation ID (`gen_xxx`) for lookup via `/v1/generation` API |
| `gatewayCost` | `DECIMAL(16,8)`, nullable | Actual cost charged by Gateway (USD) |
| `marketCost` | `DECIMAL(16,8)`, nullable | Market rate cost (USD) |

Existing token columns are retained (`promptTokens`, `completionTokens`, `cacheReadTokens`, `cacheWriteTokens`, `reasoningTokens`) — these come from the AI SDK's `usage`/`totalUsage` which reflects real provider data.

A Drizzle migration is generated to add the new columns. The `decimal` column type must be added to the import from `drizzle-orm/mysql-core`.

Consider adding an index on `messages.created_at` to support the date-range queries in the statistics APIs.

### 2. Collection Layer — Chat API Changes

**`src/app/api/chat/route.ts` — multi-step cost accumulation + `onFinish`:**

The current code uses `stopWhen: stepCountIs(5)`, allowing up to 5 tool-use steps. The `onFinish` callback's `providerMetadata` only contains the **last step's** Gateway metadata, not a cumulative total. To capture the total cost across all steps, use `onStepFinish` to accumulate cost from each step:

```typescript
// Accumulate cost across all steps (tool-use may trigger multiple generations)
let totalGatewayCost = 0;
let totalMarketCost = 0;
let lastGenerationId: string | null = null;

const result = streamText({
  // ... existing config ...
  onStepFinish: ({ providerMetadata }) => {
    const gwMeta = providerMetadata?.gateway as
      | { generationId?: string; cost?: string; marketCost?: string }
      | undefined;
    if (gwMeta?.cost) totalGatewayCost += parseFloat(gwMeta.cost);
    if (gwMeta?.marketCost) totalMarketCost += parseFloat(gwMeta.marketCost);
    if (gwMeta?.generationId) lastGenerationId = gwMeta.generationId;
  },
  onFinish: async ({ text, totalUsage, usage }) => {
    const tokenUsage = totalUsage ?? usage;

    await db.insert(messages).values({
      conversationId,
      role: "assistant",
      content: cleanText,
      model: resolvedModel,
      promptTokens: tokenUsage?.inputTokens ?? null,
      completionTokens: tokenUsage?.outputTokens ?? null,
      cacheReadTokens: tokenUsage?.inputTokenDetails?.cacheReadTokens ?? null,
      cacheWriteTokens: tokenUsage?.inputTokenDetails?.cacheWriteTokens ?? null,
      reasoningTokens: tokenUsage?.outputTokenDetails?.reasoningTokens ?? null,
      generationId: lastGenerationId,
      gatewayCost: totalGatewayCost || null,
      marketCost: totalMarketCost || null,
    });
  },
});
```

**Type safety note:** `providerMetadata.gateway` is typed as `Record<string, unknown>`. The `cost`, `marketCost`, and `generationId` fields need explicit type narrowing via `as` cast as shown above.

### 3. Statistics Layer — API Changes

**`src/app/api/user-usage/route.ts`:**

- Replace `calculateCost()` calls with `SUM(gatewayCost)` and `SUM(marketCost)` aggregation
- Change date filter from `conversations.createdAt` to `messages.createdAt` to correctly attribute cross-month usage
- Remove `ensurePricingLoaded()` call

**`src/app/api/conversation-stats/route.ts`:**

- Same pattern: replace `calculateCost()` with `SUM(gatewayCost)`
- Also fix date filter from `conversations.createdAt` to `messages.createdAt` for consistency
- Remove the supplementary `perModelRows` query (used solely for per-model cost calculation) — cost now comes directly from `gatewayCost`

### 4. Code Cleanup — Remove Local Pricing Logic

**`src/lib/ai/models.ts`:**

Remove all pricing-related code:
- `ModelPricing` interface
- `pricingCache`, `pricingCacheTime`, `CACHE_TTL_MS`
- `ensurePricingLoaded()`
- `refreshPricingCache()`
- `getModelPricing()`
- `calculateCost()`
- `calculateCostAsync()`
- `computeCost()`
- `FALLBACK_PRICING`

Retain only:
- `MODELS` array (model list for UI selection)
- `DEFAULT_MODEL` constant

### 5. UI Changes

**`src/components/user-usage/user-usage-dashboard.tsx`:**
- Display `gatewayCost` directly instead of locally calculated cost
- Token breakdown remains unchanged

**`src/components/conversation-stats/conversation-stats-dashboard.tsx`:**
- Same: use `gatewayCost` from API response

### 6. Environment Variables

**Optional new variable:**
- `AI_GATEWAY_API_KEY` — For querying `/v1/generation?id={id}` to verify or backfill usage data. Not required for normal operation.

## Files Changed

| File | Change |
|------|--------|
| `src/lib/db/schema.ts` | Add `generationId`, `gatewayCost`, `marketCost` to messages |
| `drizzle/migrations/` | New migration for added columns |
| `src/app/api/chat/route.ts` | Read `providerMetadata.gateway` in `onFinish` |
| `src/app/api/user-usage/route.ts` | `SUM(gatewayCost)`, filter by `messages.createdAt` |
| `src/app/api/conversation-stats/route.ts` | Replace `calculateCost()` with `gatewayCost` |
| `src/lib/ai/models.ts` | Remove pricing logic, keep `MODELS` + `DEFAULT_MODEL` |
| `src/components/user-usage/user-usage-dashboard.tsx` | Display `gatewayCost` |
| `src/components/conversation-stats/conversation-stats-dashboard.tsx` | Display `gatewayCost` |

## Files Unchanged

- `src/app/api/usage-stats/route.ts` — Platform stats (active users, conversations) unrelated to token/cost
- `src/lib/ai/gateway.ts` — Gateway config unchanged
- Chat UI components — No changes to conversation interface

## Notes

- Historical messages without `gatewayCost` will show cost as 0 or null in statistics. This is acceptable as the old calculated costs were inaccurate anyway.
- The `generationId` enables future backfill: a script could query `/v1/generation` for each stored ID to populate accurate historical data if needed.
