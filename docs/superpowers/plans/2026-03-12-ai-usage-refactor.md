# AI Usage Tracking Refactor Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace local cost calculation with Vercel AI Gateway's authoritative cost data, storing `generationId`, `gatewayCost`, and `marketCost` from `providerMetadata` on every assistant message.

**Architecture:** Add 3 columns to the `messages` table. Use `onStepFinish` to accumulate Gateway cost across multi-step tool-use conversations, then persist in `onFinish`. Statistics APIs switch from `calculateCost()` to `SUM(gatewayCost)`. All local pricing logic is removed.

**Tech Stack:** Drizzle ORM (MySQL), Vercel AI SDK (`streamText`), `@ai-sdk/gateway`, Next.js API routes, React

**Spec:** `docs/superpowers/specs/2026-03-12-ai-usage-refactor-design.md`

---

## File Structure

| File | Action | Responsibility |
|------|--------|----------------|
| `src/lib/db/schema.ts` | Modify | Add `generationId`, `gatewayCost`, `marketCost` columns to `messages` |
| `src/app/api/chat/route.ts` | Modify | Add `onStepFinish` for cost accumulation, update `onFinish` to persist Gateway data |
| `src/lib/ai/models.ts` | Modify | Remove all pricing logic, keep only `MODELS` + `DEFAULT_MODEL` |
| `src/app/api/user-usage/route.ts` | Modify | Use `SUM(gatewayCost)`, filter by `messages.createdAt` |
| `src/app/api/conversation-stats/route.ts` | Modify | Use `SUM(gatewayCost)`, remove `perModelRows` query |
| `src/components/user-usage/user-usage-dashboard.tsx` | Modify | Update `cost` field name to `gatewayCost` in types |
| `src/components/conversation-stats/conversation-stats-dashboard.tsx` | Modify | Update `cost` field name to `gatewayCost` in types |

---

## Chunk 1: Schema + Migration

### Task 1: Add new columns to messages schema

**Files:**
- Modify: `src/lib/db/schema.ts:1-10` (imports), `src/lib/db/schema.ts:161-177` (messages table)

- [ ] **Step 1: Add `decimal` to the drizzle import**

In `src/lib/db/schema.ts` line 1, add `decimal` to the import:

```typescript
import {
  mysqlTable,
  varchar,
  text,
  timestamp,
  int,
  unique,
  json,
  boolean,
  decimal,
} from "drizzle-orm/mysql-core";
```

- [ ] **Step 2: Add 3 new columns to the messages table**

In `src/lib/db/schema.ts`, after `reasoningTokens` (line 175) and before `createdAt` (line 176), add:

```typescript
  generationId: varchar("generation_id", { length: 64 }),
  gatewayCost: decimal("gateway_cost", { precision: 16, scale: 8 }),
  marketCost: decimal("market_cost", { precision: 16, scale: 8 }),
```

- [ ] **Step 3: Generate and review the Drizzle migration**

Run: `bunx drizzle-kit generate`
Expected: A new migration file in `drizzle/migrations/` with `ALTER TABLE messages ADD COLUMN generation_id`, `gateway_cost`, `market_cost`.

- [ ] **Step 4: Push the migration to the database**

Run: `bunx drizzle-kit push`
Expected: Migration applied successfully. New columns are nullable, so no data loss.

- [ ] **Step 5: Commit**

```bash
git add src/lib/db/schema.ts drizzle/migrations/
git commit -m "feat: add generationId, gatewayCost, marketCost columns to messages table"
```

---

## Chunk 2: Chat API — Gateway Cost Collection

### Task 2: Add onStepFinish cost accumulation and update onFinish

**Files:**
- Modify: `src/app/api/chat/route.ts:242-276`

- [ ] **Step 1: Add Gateway metadata type**

Before the `streamText` call (around line 242), add the accumulator variables:

```typescript
// Accumulate Gateway cost across all steps (tool-use may trigger multiple generations)
let totalGatewayCost = 0;
let totalMarketCost = 0;
let lastGenerationId: string | null = null;

type GatewayMeta = { generationId?: string; cost?: string; marketCost?: string };
```

- [ ] **Step 2: Add onStepFinish callback to streamText**

Inside the `streamText({...})` call, add `onStepFinish` before the existing `onFinish`:

```typescript
onStepFinish: ({ providerMetadata }) => {
  const gwMeta = providerMetadata?.gateway as GatewayMeta | undefined;
  if (gwMeta?.cost) totalGatewayCost += parseFloat(gwMeta.cost);
  if (gwMeta?.marketCost) totalMarketCost += parseFloat(gwMeta.marketCost);
  if (gwMeta?.generationId) lastGenerationId = gwMeta.generationId;
},
```

- [ ] **Step 3: Update onFinish to persist Gateway data**

Modify the `onFinish` callback. Change its signature to remove `providerMetadata` (no longer needed here) and add the three new fields to the `db.insert` call:

```typescript
onFinish: async ({ text, totalUsage, usage }) => {
  await Promise.all(mcpClients.map((c) => c.close().catch(() => {})));
  const cleanText = text
    .replace(/<think>[\s\S]*?<\/think>/g, "")
    .replace(/<\/?answer>/g, "")
    .trim();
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
    gatewayCost: totalGatewayCost ? String(totalGatewayCost) : null,
    marketCost: totalMarketCost ? String(totalMarketCost) : null,
  });
  await db
    .update(conversations)
    .set({ model: resolvedModel, updatedAt: new Date() })
    .where(eq(conversations.id, conversationId));
},
```

Note: Drizzle `decimal` columns accept `string` values, so we convert with `String()`.

- [ ] **Step 4: Verify the dev server starts without errors**

Run: `bun dev`
Expected: Server starts on port 3000 with no TypeScript errors.

- [ ] **Step 5: Manual test — send a chat message and verify DB**

1. Open `http://localhost:3000/chat`, send a message
2. Check the database: `SELECT generation_id, gateway_cost, market_cost FROM messages ORDER BY created_at DESC LIMIT 1;`
3. Expected: `generation_id` contains a `gen_xxx` value, `gateway_cost` and `market_cost` have numeric values

- [ ] **Step 6: Commit**

```bash
git add src/app/api/chat/route.ts
git commit -m "feat: capture Gateway generationId and cost in onStepFinish/onFinish"
```

---

## Chunk 3: Remove Local Pricing Logic

### Task 3: Clean up models.ts — remove all pricing code

**Files:**
- Modify: `src/lib/ai/models.ts`

- [ ] **Step 1: Replace models.ts with only MODELS and DEFAULT_MODEL**

The entire file should become:

```typescript
export const MODELS = [
  // Anthropic
  { value: "anthropic/claude-haiku-4-5", label: "Claude Haiku 4.5", description: "快速轻量，适合日常问答和简单任务" },
  // OpenAI
  { value: "openai/o4-mini", label: "o4 Mini", description: "推理型模型，擅长数学、逻辑和复杂推理" },
  // Google
  { value: "google/gemini-2.5-flash", label: "Gemini 2.5 Flash", description: "Google 快速模型，均衡速度和质量，适合日常使用" },
  // DeepSeek
  { value: "deepseek/deepseek-r1", label: "DeepSeek R1", description: "深度推理模型，数学和代码能力突出" },
  // GLM (智谱)
  { value: "zai/glm-5", label: "GLM-5", description: "智谱旗舰，中文理解优秀，适合中文场景" },
  // Qwen (通义千问)
  { value: "alibaba/qwen3.5-plus", label: "Qwen 3.5 Plus", description: "通义千问旗舰，中文能力强，适合中文写作和对话" },
] as const;

export const DEFAULT_MODEL = "anthropic/claude-haiku-4-5";
```

This removes: `ModelPricing`, `pricingCache`, `pricingCacheTime`, `CACHE_TTL_MS`, `ensurePricingLoaded`, `refreshPricingCache`, `getModelPricing`, `calculateCost`, `calculateCostAsync`, `computeCost`, `FALLBACK_PRICING`, and the `gateway` import.

- [ ] **Step 2: Verify no TypeScript errors**

Run: `bunx tsc --noEmit`
Expected: Errors in `user-usage/route.ts` and `conversation-stats/route.ts` because they still import `calculateCost` and `ensurePricingLoaded`. This is expected — we fix them in the next tasks.

- [ ] **Step 3: Commit**

```bash
git add src/lib/ai/models.ts
git commit -m "refactor: remove local pricing logic from models.ts, keep only MODELS list"
```

---

## Chunk 4: Statistics APIs Refactor

### Task 4: Refactor user-usage API

**Files:**
- Modify: `src/app/api/user-usage/route.ts`

- [ ] **Step 1: Remove pricing imports and ensurePricingLoaded call**

Change line 6 from:
```typescript
import { calculateCost, ensurePricingLoaded } from "@/lib/ai/models";
```
to: remove this import entirely.

Remove the `await ensurePricingLoaded();` call (line 25).

- [ ] **Step 2: Add gatewayCost and marketCost to the SQL query**

In the `db.select()` call, add two new fields after `reasoningTokens`:

```typescript
gatewayCost: sql<number>`COALESCE(SUM(${messages.gatewayCost}), 0)`.mapWith(Number),
```

Note: `marketCost` is not needed in this query since it is not surfaced in the API response.

- [ ] **Step 3: Fix date filter to use messages.createdAt**

Change the `.where()` clause from:
```typescript
sql`DATE(${conversations.createdAt}) >= ${from} AND DATE(${conversations.createdAt}) <= ${to}`
```
to:
```typescript
sql`DATE(${messages.createdAt}) >= ${from} AND DATE(${messages.createdAt}) <= ${to}`
```

Note: This is an intentional behavioral change — conversations with zero messages will no longer appear in results (previously they could appear due to LEFT JOIN). This is correct since conversations without messages have no usage to report.

- [ ] **Step 4: Replace calculateCost with gatewayCost in the aggregation loop**

In the `for (const r of rows)` loop, replace:
```typescript
const cost = calculateCost(r.model, r.promptTokens, r.completionTokens, {
  cacheReadTokens: r.cacheReadTokens,
  cacheWriteTokens: r.cacheWriteTokens,
  reasoningTokens: r.reasoningTokens,
});
```
with:
```typescript
const cost = r.gatewayCost;
```

And in the `u.models[r.model]` assignment, also use `r.gatewayCost` instead of `cost` for the `cost` field (they are now the same).

- [ ] **Step 5: Verify TypeScript compiles**

Run: `bunx tsc --noEmit`
Expected: Only errors remaining should be in `conversation-stats/route.ts`.

- [ ] **Step 6: Commit**

```bash
git add src/app/api/user-usage/route.ts
git commit -m "refactor: user-usage API uses Gateway cost, filter by messages.createdAt"
```

### Task 5: Refactor conversation-stats API

**Files:**
- Modify: `src/app/api/conversation-stats/route.ts`

- [ ] **Step 1: Remove pricing imports and ensurePricingLoaded call**

Remove line 6: `import { calculateCost, ensurePricingLoaded } from "@/lib/ai/models";`
Remove line 25: `await ensurePricingLoaded();`

- [ ] **Step 2: Add gatewayCost to the main query and remove unused token columns**

In the main `db.select()` call (lines 28-54):
- Add after `completionTokens`:
```typescript
gatewayCost: sql<number>`COALESCE(SUM(${messages.gatewayCost}), 0)`.mapWith(Number),
```
- Remove `cacheReadTokens`, `cacheWriteTokens`, `reasoningTokens` from the SELECT — they were only used for `calculateCost()` which is now removed, and they are not returned in the API response.

- [ ] **Step 3: Fix date filter to use messages.createdAt**

Change the `.where()` clause from:
```typescript
sql`DATE(${conversations.createdAt}) >= ${from} AND DATE(${conversations.createdAt}) <= ${to}`
```
to:
```typescript
sql`DATE(${messages.createdAt}) >= ${from} AND DATE(${messages.createdAt}) <= ${to}`
```

Also update the `fileStats` subquery (line 65) to match:
```typescript
sql`${chatAttachments.conversationId} IN (SELECT c.id FROM conversations c INNER JOIN messages m ON m.conversation_id = c.id WHERE DATE(m.created_at) >= ${from} AND DATE(m.created_at) <= ${to})`
```

- [ ] **Step 4: Remove the entire perModelRows query and costMap**

Delete lines 78-109 (the `perModelRows` query, the `costMap` loop, and all related code). This entire block is no longer needed.

- [ ] **Step 4: Update conversationsWithCost to use gatewayCost directly**

Change:
```typescript
const conversationsWithCost = rows.map((r) => {
    const cost = costMap[r.conversationId] ?? 0;
    return {
      ...
      cost,
    };
});
```
to:
```typescript
const conversationsWithCost = rows.map((r) => ({
  id: r.conversationId,
  title: r.title,
  model: r.model,
  skillName: r.skillName,
  userName: r.userName,
  userPhone: r.userPhone,
  createdAt: r.createdAt,
  inputChars: r.inputChars,
  outputChars: r.outputChars,
  messageCount: r.messageCount,
  fileCount: fileCountMap[r.conversationId] ?? 0,
  fileChars: fileCharsMap[r.conversationId] ?? 0,
  promptTokens: r.promptTokens,
  completionTokens: r.completionTokens,
  cost: r.gatewayCost,
}));
```

- [ ] **Step 5: Verify full TypeScript compilation**

Run: `bunx tsc --noEmit`
Expected: No errors.

- [ ] **Step 6: Verify dev server starts**

Run: `bun dev`
Expected: Server starts without errors.

- [ ] **Step 7: Commit**

```bash
git add src/app/api/conversation-stats/route.ts
git commit -m "refactor: conversation-stats API uses Gateway cost, remove perModelRows query"
```

---

## Chunk 5: UI Updates

### Task 6: Update UI components

**Files:**
- Modify: `src/components/user-usage/user-usage-dashboard.tsx:14` (imports)
- Modify: `src/components/conversation-stats/conversation-stats-dashboard.tsx`

- [ ] **Step 1: Verify user-usage-dashboard needs no changes**

The `user-usage-dashboard.tsx` imports `MODELS` from `@/lib/ai/models` (line 14) — this import is still valid since `MODELS` is retained. The `cost` field in the API response is still named `cost` (we set it from `r.gatewayCost` in the API). No type changes needed.

Run: `bunx tsc --noEmit`
Expected: No errors.

- [ ] **Step 2: Verify conversation-stats-dashboard needs no changes**

The `ConversationRow` interface uses `cost: number` (line 31) which matches the API response. No changes needed.

- [ ] **Step 3: Manual end-to-end test**

1. Send a chat message at `http://localhost:3000/chat`
2. Visit the user-usage dashboard in the console — verify cost shows a non-zero value
3. Visit the conversation-stats dashboard — verify cost shows a non-zero value
4. Verify the costs are consistent between the two views

- [ ] **Step 4: Final build check**

Run: `bun run build`
Expected: Build succeeds with no errors.

- [ ] **Step 5: Commit (if any changes were needed)**

If no changes were needed, skip this step. Otherwise:
```bash
git add src/components/
git commit -m "fix: update UI components for Gateway cost data"
```

---

## Chunk 6: Final Verification

### Task 7: Full verification and cleanup

- [ ] **Step 1: Verify no remaining references to removed functions**

Search for any remaining imports of `calculateCost`, `ensurePricingLoaded`, `FALLBACK_PRICING`, `calculateCostAsync`, `computeCost`, `getModelPricing`, `pricingCache` across the codebase. There should be zero matches (excluding the spec/plan docs).

- [ ] **Step 2: Run lint**

Run: `bun run lint`
Expected: No errors.

- [ ] **Step 3: Run build**

Run: `bun run build`
Expected: Build succeeds.

- [ ] **Step 4: Final commit (if any fixes needed)**

```bash
git add -A
git commit -m "chore: final cleanup for AI usage refactor"
```

---

## Deferred Items

The following items from the spec were intentionally deferred:

- **Index on `messages.created_at`**: Consider adding if query performance degrades after switching date filters. Monitor first.
- **`AI_GATEWAY_API_KEY` env var**: Only needed for backfill scripts or verification. Not required for normal operation.
