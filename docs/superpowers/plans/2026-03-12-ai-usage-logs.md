# AI Usage Logs Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create a unified `ai_usage_logs` table to track all Vercel AI Gateway calls (chat + skill-generate), with a shared `logGatewayUsage()` utility, and migrate statistics APIs to query from it.

**Architecture:** New `ai_usage_logs` table as the single source of truth for Gateway usage. Shared `logGatewayUsage()` utility handles fire-and-forget logging. Chat API uses `.$returningId()` to link usage logs to messages. Statistics APIs switch from querying `messages` to querying `ai_usage_logs`. Gateway fields removed from `messages` table.

**Tech Stack:** Drizzle ORM (MySQL), Vercel AI SDK (`streamText`), `@ai-sdk/gateway`, Next.js API routes

**Spec:** `docs/superpowers/specs/2026-03-12-ai-usage-logs-design.md`

---

## File Structure

| File | Action | Responsibility |
|------|--------|----------------|
| `src/lib/db/schema.ts` | Modify | Add `aiUsageLogs` table; remove `generationId`/`gatewayCost`/`marketCost` from messages |
| `src/lib/ai/usage-logger.ts` | Create | Shared `logGatewayUsage()` function |
| `src/app/api/chat/route.ts` | Modify | Use `logGatewayUsage()`, get messageId via `.$returningId()`, remove Gateway fields from messages insert |
| `src/app/api/skills/generate/route.ts` | Modify | Add `onStepFinish`/`onFinish` with `logGatewayUsage()` |
| `src/app/api/user-usage/route.ts` | Modify | Query `ai_usage_logs` instead of messages |
| `src/app/api/conversation-stats/route.ts` | Modify | JOIN `ai_usage_logs` for cost data |

---

## Chunk 1: Schema + Utility

### Task 1: Add `aiUsageLogs` table and remove Gateway fields from messages

**Files:**
- Modify: `src/lib/db/schema.ts:1-11` (imports), `src/lib/db/schema.ts:162-181` (messages table)

- [ ] **Step 1: Add `aiUsageLogs` table to schema**

After the `messages` table definition (after line 181), add:

```typescript
export const aiUsageLogs = mysqlTable("ai_usage_logs", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  userId: varchar("user_id", { length: 36 })
    .references(() => user.id, { onDelete: "cascade" })
    .notNull(),
  source: varchar("source", { length: 50 }).notNull(),
  messageId: varchar("message_id", { length: 36 }).references(
    () => messages.id,
    { onDelete: "set null" }
  ),
  conversationId: varchar("conversation_id", { length: 36 }),
  model: varchar("model", { length: 255 }),
  promptTokens: int("prompt_tokens"),
  completionTokens: int("completion_tokens"),
  cacheReadTokens: int("cache_read_tokens"),
  cacheWriteTokens: int("cache_write_tokens"),
  reasoningTokens: int("reasoning_tokens"),
  generationId: varchar("generation_id", { length: 64 }),
  gatewayCost: decimal("gateway_cost", { precision: 16, scale: 8 }),
  marketCost: decimal("market_cost", { precision: 16, scale: 8 }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
}, (t) => [
  index("idx_user_created").on(t.userId, t.createdAt),
  index("idx_conversation").on(t.conversationId),
  index("idx_message").on(t.messageId),
]);
```

Also add `index` to the imports from `drizzle-orm/mysql-core` (line 1 of schema.ts).

- [ ] **Step 2: Remove Gateway fields from messages table**

In the `messages` table definition, remove these three lines (lines 177-179):

```typescript
  generationId: varchar("generation_id", { length: 64 }),
  gatewayCost: decimal("gateway_cost", { precision: 16, scale: 8 }),
  marketCost: decimal("market_cost", { precision: 16, scale: 8 }),
```

Also remove `decimal` from the import on line 1 if it is no longer used elsewhere. Check: `decimal` is still used in `aiUsageLogs`, so keep it.

- [ ] **Step 3: Push schema changes to database**

Run: `bunx drizzle-kit push` (reads DATABASE_URL from `.env.local` / `.env.development`)
Expected: New `ai_usage_logs` table created, three columns dropped from `messages`.

> **Note:** If this has been deployed to production, first run a migration script to copy existing `messages.gatewayCost`/`marketCost`/`generationId` data into `ai_usage_logs` before pushing the schema change.

- [ ] **Step 4: Commit**

```bash
git add src/lib/db/schema.ts
git commit -m "feat: add ai_usage_logs table, remove Gateway fields from messages"
```

### Task 2: Create shared `logGatewayUsage()` utility

**Files:**
- Create: `src/lib/ai/usage-logger.ts`

- [ ] **Step 1: Create the usage-logger file**

```typescript
import { db } from "@/lib/db";
import { aiUsageLogs } from "@/lib/db/schema";

type GatewayMeta = { generationId?: string; cost?: string; marketCost?: string };

export type { GatewayMeta };

export async function logGatewayUsage(params: {
  userId: string;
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
  } catch (err) {
    console.error("[usage-logger] Failed to log Gateway usage:", err);
  }
}
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `bunx tsc --noEmit 2>&1 | head -20`
Expected: Errors only in `chat/route.ts` and `user-usage/route.ts` and `conversation-stats/route.ts` (they still reference removed `messages.gatewayCost` etc). This is expected.

- [ ] **Step 3: Commit**

```bash
git add src/lib/ai/usage-logger.ts
git commit -m "feat: add shared logGatewayUsage() utility with fire-and-forget error handling"
```

---

## Chunk 2: Chat API + Skills Generate API

### Task 3: Update chat API to use `logGatewayUsage()`

**Files:**
- Modify: `src/app/api/chat/route.ts:6-13` (imports), `src/app/api/chat/route.ts:244-291` (streamText block)

- [ ] **Step 1: Add import for logGatewayUsage and GatewayMeta**

Add after existing imports (line 19):

```typescript
import { logGatewayUsage, type GatewayMeta } from "@/lib/ai/usage-logger";
```

Remove the local `type GatewayMeta` definition at line 249.

- [ ] **Step 2: Update onFinish — use `.$returningId()` for messages insert, call logGatewayUsage**

Replace the current `onFinish` callback (lines 266-291) with:

```typescript
    onFinish: async ({ text, totalUsage, usage }) => {
      await Promise.all(mcpClients.map((c) => c.close().catch(() => {})));
      const cleanText = text
        .replace(/<think>[\s\S]*?<\/think>/g, "")
        .replace(/<\/?answer>/g, "")
        .trim();
      const tokenUsage = totalUsage ?? usage;
      const [insertedMsg] = await db.insert(messages).values({
        conversationId,
        role: "assistant",
        content: cleanText,
        model: resolvedModel,
        promptTokens: tokenUsage?.inputTokens ?? null,
        completionTokens: tokenUsage?.outputTokens ?? null,
        cacheReadTokens: tokenUsage?.inputTokenDetails?.cacheReadTokens ?? null,
        cacheWriteTokens: tokenUsage?.inputTokenDetails?.cacheWriteTokens ?? null,
        reasoningTokens: tokenUsage?.outputTokenDetails?.reasoningTokens ?? null,
      }).$returningId();
      await db
        .update(conversations)
        .set({ model: resolvedModel, updatedAt: new Date() })
        .where(eq(conversations.id, conversationId));
      await logGatewayUsage({
        userId: user.id,
        source: "chat",
        messageId: insertedMsg?.id,
        conversationId,
        model: resolvedModel,
        tokenUsage,
        totalGatewayCost,
        totalMarketCost,
        lastGenerationId,
      });
    },
```

- [ ] **Step 3: Verify TypeScript compiles for this file**

Run: `bunx tsc --noEmit 2>&1 | grep chat/route`
Expected: No errors for `chat/route.ts`.

- [ ] **Step 4: Commit**

```bash
git add src/app/api/chat/route.ts
git commit -m "refactor: chat API uses logGatewayUsage(), remove Gateway fields from messages insert"
```

### Task 4: Add usage tracking to skills generate API

**Files:**
- Modify: `src/app/api/skills/generate/route.ts`

- [ ] **Step 1: Rewrite the entire file with usage tracking**

```typescript
import { streamText, type UIMessage, convertToModelMessages } from "ai";
import { gateway } from "@ai-sdk/gateway";
import { getUser } from "@/lib/auth-server";
import { logGatewayUsage, type GatewayMeta } from "@/lib/ai/usage-logger";

const SYSTEM_PROMPT = `你是一个技能创建助手。你通过结构化的两阶段流程帮助用户创建 AI 技能。

## 阶段一：提问

当用户告诉你技能的名称和作用后，你**必须**返回一个 \`\`\`questions 代码块，包含 3-6 个结构化问题，帮助你更好地了解用户需求。

问题类型：
- "single"：单选题，提供 options 数组
- "multi"：多选题，提供 options 数组
- "text"：文本输入，提供 placeholder 提示

格式示例：
\`\`\`questions
{
  "questions": [
    { "id": "q1", "type": "single", "label": "技能的目标用户是？", "options": ["开发者", "产品经理", "设计师", "通用"] },
    { "id": "q2", "type": "multi", "label": "需要哪些核心能力？", "options": ["代码生成", "文档撰写", "数据分析", "问题解答"] },
    { "id": "q3", "type": "text", "label": "还有什么特殊要求？", "placeholder": "例如：输出格式、语言风格、特定领域知识..." }
  ]
}
\`\`\`

重要规则：
- 问题要针对用户描述的技能进行个性化设计，不要使用通用模板
- 问题数量至少 5 个，复杂技能可以更多（最多 8 个）
- 每个问题必须有唯一的 id（q1, q2, q3...）
- 单选和多选题的 options 通常 3-5 个选项
- 不要在 \`\`\`questions 块之外输出其他内容

## 阶段二：生成技能

当用户提交问题的回答后，根据用户的名称、描述和回答，生成一个完整的 SKILL.md 格式技能定义。

SKILL.md 格式：以 YAML front matter 开头（用 --- 包裹），包含 name、description 和 category 字段，后面是系统提示词正文。

category 是技能的分类标签，常见分类如：写作、审核、编程、分析、翻译、教育、创意、客服、研究等。根据技能的主要用途选择最合适的分类，也可以使用其他合适的分类名称。

你**必须**将结果放在 \`\`\`skill 代码块中：
\`\`\`skill
---
name: "技能名称"
description: "技能描述"
category: "审核"
---

你是一位专业的...（系统提示词正文）
\`\`\`

重要规则：
- 系统提示词要详细、专业，充分体现用户的需求和偏好
- 不要在 \`\`\`skill 块之外输出其他内容

## 优化模式

当用户提交的消息以"我想优化一个已有的技能"开头时，说明用户希望改进一个已有技能。此时：
- 仔细阅读用户提供的现有技能内容（名称、描述、系统提示词）
- 分析现有技能的优缺点
- 提出的问题应围绕**改进方向**，例如：现有提示词哪些方面需要加强？是否需要增加新的能力？输出格式是否需要调整？
- 问题格式与阶段一完全相同（\`\`\`questions 代码块）
- 用户回答后，生成**优化后的完整技能**（\`\`\`skill 代码块），而不是增量修改`;

export async function POST(req: Request) {
  const user = await getUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { messages: uiMessages }: { messages: UIMessage[] } = await req.json();

  const resolvedModel = "anthropic/claude-sonnet-4-6";

  let totalGatewayCost = 0;
  let totalMarketCost = 0;
  let lastGenerationId: string | null = null;

  const result = streamText({
    model: gateway(resolvedModel),
    system: SYSTEM_PROMPT,
    messages: await convertToModelMessages(uiMessages),
    providerOptions: {
      gateway: { user: user.id },
    },
    onStepFinish: ({ providerMetadata }) => {
      const gwMeta = providerMetadata?.gateway as GatewayMeta | undefined;
      if (gwMeta?.cost) totalGatewayCost += parseFloat(gwMeta.cost);
      if (gwMeta?.marketCost) totalMarketCost += parseFloat(gwMeta.marketCost);
      if (gwMeta?.generationId) lastGenerationId = gwMeta.generationId;
    },
    onFinish: async ({ totalUsage, usage }) => {
      await logGatewayUsage({
        userId: user.id,
        source: "skill-generate",
        model: resolvedModel,
        tokenUsage: totalUsage ?? usage,
        totalGatewayCost,
        totalMarketCost,
        lastGenerationId,
      });
    },
  });

  return result.toUIMessageStreamResponse();
}
```

- [ ] **Step 2: Verify TypeScript compiles for this file**

Run: `bunx tsc --noEmit 2>&1 | grep skills/generate`
Expected: No errors.

- [ ] **Step 3: Commit**

```bash
git add src/app/api/skills/generate/route.ts
git commit -m "feat: add Gateway usage tracking to skills/generate API"
```

---

## Chunk 3: Statistics APIs

### Task 5: Refactor user-usage API to query ai_usage_logs

**Files:**
- Modify: `src/app/api/user-usage/route.ts`

- [ ] **Step 1: Rewrite user-usage route**

Replace entire file:

```typescript
import { NextRequest, NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { aiUsageLogs, user } from "@/lib/db/schema";
import { requirePermission } from "@/lib/admin-auth";

export async function GET(req: NextRequest) {
  const admin = await requirePermission("isSuperAdmin");
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = req.nextUrl;
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  if (!from || !to) {
    return NextResponse.json(
      { error: "Missing from/to query params" },
      { status: 400 }
    );
  }

  // Per-user, per-model token aggregation from ai_usage_logs
  const rows = await db
    .select({
      userId: aiUsageLogs.userId,
      userName: user.name,
      userPhone: user.phoneNumber,
      model: aiUsageLogs.model,
      conversationCount: sql<number>`COUNT(DISTINCT ${aiUsageLogs.conversationId})`.mapWith(Number),
      aiCallCount: sql<number>`COUNT(${aiUsageLogs.id})`.mapWith(Number),
      promptTokens: sql<number>`COALESCE(SUM(${aiUsageLogs.promptTokens}), 0)`.mapWith(Number),
      completionTokens: sql<number>`COALESCE(SUM(${aiUsageLogs.completionTokens}), 0)`.mapWith(Number),
      gatewayCost: sql<number>`COALESCE(SUM(${aiUsageLogs.gatewayCost}), 0)`.mapWith(Number),
    })
    .from(aiUsageLogs)
    .leftJoin(user, sql`${user.id} = ${aiUsageLogs.userId}`)
    .where(
      sql`DATE(${aiUsageLogs.createdAt}) >= ${from} AND DATE(${aiUsageLogs.createdAt}) <= ${to}`
    )
    .groupBy(
      aiUsageLogs.userId,
      user.name,
      user.phoneNumber,
      aiUsageLogs.model
    );

  // Aggregate per user across all models
  const userMap: Record<string, {
    userId: string;
    userName: string | null;
    userPhone: string | null;
    conversationCount: number;
    aiCallCount: number;
    promptTokens: number;
    completionTokens: number;
    cost: number;
    models: Record<string, { promptTokens: number; completionTokens: number; cost: number; conversationCount: number }>;
  }> = {};

  for (const r of rows) {
    if (!userMap[r.userId]) {
      userMap[r.userId] = {
        userId: r.userId,
        userName: r.userName,
        userPhone: r.userPhone,
        conversationCount: 0,
        aiCallCount: 0,
        promptTokens: 0,
        completionTokens: 0,
        cost: 0,
        models: {},
      };
    }
    const u = userMap[r.userId];
    const cost = r.gatewayCost;
    u.conversationCount += r.conversationCount;
    u.aiCallCount += r.aiCallCount;
    u.promptTokens += r.promptTokens;
    u.completionTokens += r.completionTokens;
    u.cost += cost;

    if (r.model) {
      u.models[r.model] = {
        promptTokens: r.promptTokens,
        completionTokens: r.completionTokens,
        cost,
        conversationCount: r.conversationCount,
      };
    }
  }

  const users = Object.values(userMap).sort((a, b) => b.cost - a.cost);

  const totalPromptTokens = users.reduce((sum, u) => sum + u.promptTokens, 0);
  const totalCompletionTokens = users.reduce((sum, u) => sum + u.completionTokens, 0);
  const totalCost = users.reduce((sum, u) => sum + u.cost, 0);
  const totalConversations = users.reduce((sum, u) => sum + u.conversationCount, 0);

  return NextResponse.json({
    summary: {
      totalUsers: users.length,
      totalConversations,
      totalPromptTokens,
      totalCompletionTokens,
      totalCost,
    },
    users,
  });
}
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `bunx tsc --noEmit 2>&1 | grep user-usage`
Expected: No errors.

- [ ] **Step 3: Commit**

```bash
git add src/app/api/user-usage/route.ts
git commit -m "refactor: user-usage API queries ai_usage_logs for unified usage tracking"
```

### Task 6: Refactor conversation-stats API to JOIN ai_usage_logs

**Files:**
- Modify: `src/app/api/conversation-stats/route.ts`

- [ ] **Step 1: Update imports to include aiUsageLogs**

Change line 4 from:
```typescript
import { conversations, messages, user, chatAttachments, skills } from "@/lib/db/schema";
```
to:
```typescript
import { conversations, messages, user, chatAttachments, skills, aiUsageLogs } from "@/lib/db/schema";
```

- [ ] **Step 2: Replace gatewayCost query with ai_usage_logs subquery**

In the main `db.select()` call, replace line 39:
```typescript
      gatewayCost: sql<number>`COALESCE(SUM(${messages.gatewayCost}), 0)`.mapWith(Number),
```
with a correlated subquery:
```typescript
      gatewayCost: sql<number>`COALESCE((SELECT SUM(${aiUsageLogs.gatewayCost}) FROM ${aiUsageLogs} WHERE ${aiUsageLogs.conversationId} = ${conversations.id}), 0)`.mapWith(Number),
```

- [ ] **Step 3: Verify full TypeScript compilation**

Run: `bunx tsc --noEmit`
Expected: No errors.

- [ ] **Step 4: Run build**

Run: `bun run build 2>&1 | tail -5`
Expected: Build succeeds.

- [ ] **Step 5: Commit**

```bash
git add src/app/api/conversation-stats/route.ts
git commit -m "refactor: conversation-stats uses ai_usage_logs for cost data"
```

---

## Chunk 4: Final Verification

### Task 7: Full verification and cleanup

- [ ] **Step 1: Verify no remaining references to removed messages fields**

Search for `messages.gatewayCost`, `messages.marketCost`, `messages.generationId` across the codebase. There should be zero matches in source files.

- [ ] **Step 2: Run lint**

Run: `bun run lint`
Expected: No new errors in changed files.

- [ ] **Step 3: Run build**

Run: `bun run build`
Expected: Build succeeds.

- [ ] **Step 4: Commit if any fixes needed**

```bash
git add -A
git commit -m "chore: final cleanup for ai_usage_logs migration"
```
