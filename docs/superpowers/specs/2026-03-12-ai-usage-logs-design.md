# AI Usage Logs — Unified Gateway Usage Tracking

## Problem

Only the chat API (`/api/chat`) records Gateway usage. The skill generation API (`/api/skills/generate`) also calls the Vercel AI Gateway but does not track token consumption or cost. Any future Gateway-calling endpoints would have the same gap.

Additionally, the current approach stores Gateway cost data directly in the `messages` table, coupling usage tracking to chat-specific data structures.

## Solution

Create a dedicated `ai_usage_logs` table as the single source of truth for all Gateway API calls. Extract a shared `logGatewayUsage()` utility function that both chat and skill-generate APIs use. Remove Gateway-specific fields from the `messages` table.

## Design

### 1. Data Layer — New `ai_usage_logs` Table

**`src/lib/db/schema.ts`:**

| Column | Type | Description |
|--------|------|-------------|
| `id` | `VARCHAR(36)`, PK | UUID |
| `userId` | `VARCHAR(36)`, FK → user.id, NOT NULL | The user who made the call |
| `source` | `VARCHAR(50)`, NOT NULL | Call origin: `'chat'`, `'skill-generate'`, or future sources |
| `messageId` | `VARCHAR(36)`, FK → messages.id, nullable | Links to specific message (chat only) |
| `conversationId` | `VARCHAR(36)`, nullable | Links to conversation (chat only) |
| `model` | `VARCHAR(255)`, nullable | Model ID used |
| `promptTokens` | `INT`, nullable | Input tokens |
| `completionTokens` | `INT`, nullable | Output tokens |
| `cacheReadTokens` | `INT`, nullable | Cached input tokens |
| `cacheWriteTokens` | `INT`, nullable | Cache creation tokens |
| `reasoningTokens` | `INT`, nullable | Reasoning output tokens |
| `generationId` | `VARCHAR(64)`, nullable | Gateway generation ID (`gen_xxx`) |
| `gatewayCost` | `DECIMAL(16,8)`, nullable | Actual Gateway cost (USD) |
| `marketCost` | `DECIMAL(16,8)`, nullable | Market rate cost (USD) |
| `createdAt` | `TIMESTAMP`, NOT NULL | |

**Indexes:**
- `(userId, createdAt)` — for user-usage date-range queries
- `(conversationId)` — for conversation-stats JOIN
- `(messageId)` — for per-message usage lookup

### 2. Data Layer — Remove Gateway Fields from `messages`

Remove the three fields added in the previous refactor:
- `generationId`
- `gatewayCost`
- `marketCost`

These are now stored exclusively in `ai_usage_logs`. Token fields (`promptTokens`, `completionTokens`, etc.) also remain on `messages` — the chat API continues to dual-write tokens to both tables. The `messages` token fields serve as a convenient denormalized copy for display purposes, while `ai_usage_logs` is the authoritative source for statistics and billing.

### 3. Shared Utility — `src/lib/ai/usage-logger.ts`

New file exporting `logGatewayUsage()`:

```typescript
export async function logGatewayUsage(params: {
  userId: string;
  source: 'chat' | 'skill-generate';
  messageId?: string | null;
  conversationId?: string | null;
  model: string;
  tokenUsage: {
    inputTokens?: number | null;
    outputTokens?: number | null;
    inputTokenDetails?: { cacheReadTokens?: number | null; cacheWriteTokens?: number | null } | null;
    outputTokenDetails?: { reasoningTokens?: number | null } | null;
  };
  totalGatewayCost: number;
  totalMarketCost: number;
  lastGenerationId: string | null;
}): Promise<void>
```

This function inserts a single row into `ai_usage_logs`. It uses fire-and-forget error handling (try/catch with `console.error`) — usage logging failures must not block the user's response.

**Implementation note:** In the chat API, the message must be inserted first using `.$returningId()` to obtain the `messageId` before calling `logGatewayUsage()`.

### 4. Collection Layer — Chat API Changes

**`src/app/api/chat/route.ts`:**

- Keep `onStepFinish` for cost accumulation (already implemented)
- In `onFinish`: insert message into `messages` (without Gateway fields), get returned `messageId`, then call `logGatewayUsage({ source: 'chat', messageId, conversationId, ... })`
- Remove `generationId`, `gatewayCost`, `marketCost` from the `messages.insert()` call

### 5. Collection Layer — Skills Generate API Changes

**`src/app/api/skills/generate/route.ts`:**

- Add `onStepFinish` for Gateway cost accumulation (same pattern as chat)
- Add `onFinish` that calls `logGatewayUsage({ source: 'skill-generate', ... })` with no messageId/conversationId
- Add `providerOptions.gateway.user` for user tagging (currently missing)

### 6. Statistics Layer Changes

**`src/app/api/user-usage/route.ts`:**

- Query `ai_usage_logs` instead of `messages` JOIN `conversations`
- Group by `userId`, `model`
- `SUM(gatewayCost)` for cost, `SUM(promptTokens)` / `SUM(completionTokens)` for tokens
- Filter by `ai_usage_logs.createdAt` date range
- Can now show per-source breakdown (chat vs skill-generate) if desired

**`src/app/api/conversation-stats/route.ts`:**

- Main query remains on `conversations` JOIN `messages` for conversation-level stats (chars, message count, etc.)
- JOIN `ai_usage_logs` via `conversationId` for cost data instead of reading from `messages`

### 7. UI Changes

Dashboard components (`user-usage-dashboard.tsx`, `conversation-stats-dashboard.tsx`) need no changes — the API response shape remains the same (`cost` field).

## Files Changed

| File | Change |
|------|--------|
| `src/lib/db/schema.ts` | Add `aiUsageLogs` table; remove `generationId`/`gatewayCost`/`marketCost` from messages |
| `src/lib/ai/usage-logger.ts` | **New** — shared `logGatewayUsage()` function |
| `src/app/api/chat/route.ts` | Use `logGatewayUsage()`, remove Gateway fields from messages insert |
| `src/app/api/skills/generate/route.ts` | Add `onStepFinish`/`onFinish` with `logGatewayUsage()` |
| `src/app/api/user-usage/route.ts` | Query `ai_usage_logs` instead of messages |
| `src/app/api/conversation-stats/route.ts` | JOIN `ai_usage_logs` for cost data |

## Files Unchanged

- `src/lib/ai/models.ts` — Already cleaned up, only MODELS + DEFAULT_MODEL
- `src/lib/ai/gateway.ts` — Gateway config unchanged
- `src/components/user-usage/user-usage-dashboard.tsx` — API response shape unchanged
- `src/components/conversation-stats/conversation-stats-dashboard.tsx` — API response shape unchanged
- `src/app/api/usage-stats/route.ts` — Platform stats unrelated to token/cost

## Notes

- The `source` field is extensible — any future Gateway-calling endpoint just needs to call `logGatewayUsage()` with a new source value.
- Historical messages that already have `gatewayCost` in the `messages` table from the previous refactor will lose that data when the columns are dropped. Since the previous refactor was just committed and not yet deployed to production, this is acceptable. If it has been deployed, a migration script should copy existing data to `ai_usage_logs` before dropping columns.
