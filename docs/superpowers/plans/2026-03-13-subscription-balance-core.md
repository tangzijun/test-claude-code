# 套餐余额核心系统 Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add subscription plans, org balance, transaction logging, and AI usage billing to the platform.

**Architecture:** New Drizzle schema tables (`plans`, `orgSubscriptions`, `orgBalance`, `orgTransactions`) with a `BillingService` that checks balance before AI calls and deducts cost after. The existing `logGatewayUsage` function is extended to also perform billing. Admin APIs for plan CRUD, org account APIs for balance/subscription info.

**Tech Stack:** Drizzle ORM (MySQL), Next.js API routes, existing admin-auth permission system

---

## File Structure

### New Files
| File | Responsibility |
|------|---------------|
| `src/lib/db/schema.ts` (modify) | Add 4 new tables: `plans`, `orgSubscriptions`, `orgBalance`, `orgTransactions`. Add `orgId` to `aiUsageLogs` |
| `src/lib/billing/service.ts` | Core billing logic: `checkBalance()`, `deductCost()`, `getOrgForUser()` |
| `src/lib/billing/quota-reset.ts` | Cron-compatible function to reset monthly quotas |
| `src/app/api/admin/plans/route.ts` | GET (list) / POST (create) plans |
| `src/app/api/admin/plans/[id]/route.ts` | PUT (update) / archive plan |
| `src/app/api/admin/orgs/[id]/adjust-balance/route.ts` | POST: admin manual balance adjustment |
| `src/app/api/orgs/[id]/account/route.ts` | GET: org account info (subscription, balance, quota) |
| `src/app/api/orgs/[id]/transactions/route.ts` | GET: transaction history with pagination |

### Modified Files
| File | Change |
|------|--------|
| `src/lib/ai/usage-logger.ts` | Add orgId param, call `deductCost()` after logging |
| `src/app/api/chat/route.ts` | Add pre-call balance check, pass orgId to logger |
| `src/app/api/skills/generate/route.ts` | Same balance check + orgId pass-through |
| `src/lib/admin-auth.ts` | Add `canManagePlans` permission |
| `src/lib/db/schema.ts` | Add `canManagePlans` boolean to `admins` table |

---

## Chunk 1: Schema & Billing Core

### Task 1: Add New Schema Tables

**Files:**
- Modify: `src/lib/db/schema.ts`

- [ ] **Step 1: Add `plans` table definition**

Add after the `admins` table definition in `src/lib/db/schema.ts`:

```typescript
// ── billing tables ──

export const plans = mysqlTable("plans", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: varchar("name", { length: 100 }).notNull(),
  description: text("description"),
  monthlyPrice: decimal("monthly_price", { precision: 10, scale: 2 }).notNull(),
  yearlyPrice: decimal("yearly_price", { precision: 10, scale: 2 }).notNull(),
  monthlyQuota: decimal("monthly_quota", { precision: 10, scale: 2 }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("active"), // 'active' | 'archived'
  sortOrder: int("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
});
```

- [ ] **Step 2: Add `orgSubscriptions` table definition**

```typescript
export const orgSubscriptions = mysqlTable("org_subscriptions", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  orgId: varchar("org_id", { length: 36 })
    .references(() => orgs.id, { onDelete: "cascade" })
    .notNull(),
  planId: varchar("plan_id", { length: 36 })
    .references(() => plans.id)
    .notNull(),
  cycle: varchar("cycle", { length: 20 }).notNull(), // 'monthly' | 'yearly'
  startDate: timestamp("start_date", { mode: "date" }).notNull(),
  endDate: timestamp("end_date", { mode: "date" }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("active"), // 'active' | 'expired' | 'cancelled'
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
});
```

- [ ] **Step 3: Add `orgBalance` table definition**

```typescript
export const orgBalance = mysqlTable("org_balance", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  orgId: varchar("org_id", { length: 36 })
    .references(() => orgs.id, { onDelete: "cascade" })
    .notNull()
    .unique(),
  balance: decimal("balance", { precision: 16, scale: 8 }).notNull().default("0"),
  quotaBalance: decimal("quota_balance", { precision: 16, scale: 8 }).notNull().default("0"),
  quotaResetAt: timestamp("quota_reset_at", { mode: "date" }),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
});
```

- [ ] **Step 4: Add `orgTransactions` table definition**

```typescript
export const orgTransactions = mysqlTable("org_transactions", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  orgId: varchar("org_id", { length: 36 })
    .references(() => orgs.id, { onDelete: "cascade" })
    .notNull(),
  type: varchar("type", { length: 20 }).notNull(), // 'subscribe' | 'renew' | 'recharge' | 'consume' | 'refund' | 'system'
  amount: decimal("amount", { precision: 16, scale: 8 }).notNull(), // positive = credit, negative = debit
  balanceBefore: decimal("balance_before", { precision: 16, scale: 8 }).notNull(),
  balanceAfter: decimal("balance_after", { precision: 16, scale: 8 }).notNull(),
  description: varchar("description", { length: 500 }),
  paymentMethod: varchar("payment_method", { length: 20 }), // 'wechat' | 'alipay' | 'system'
  paymentTradeNo: varchar("payment_trade_no", { length: 200 }),
  operatorUserId: varchar("operator_user_id", { length: 36 }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
}, (t) => [
  index("idx_org_created").on(t.orgId, t.createdAt),
]);
```

- [ ] **Step 5: Add `orgId` column to `aiUsageLogs` table**

In the existing `aiUsageLogs` definition, add after `userId`:

```typescript
  orgId: varchar("org_id", { length: 36 }),
```

And add an index in the index array:

```typescript
  index("idx_org").on(t.orgId),
```

- [ ] **Step 6: Add `canManagePlans` to `admins` table**

In the existing `admins` table definition, add:

```typescript
  canManagePlans: boolean("can_manage_plans").default(false).notNull(),
```

- [ ] **Step 7: Generate and run migration**

```bash
bunx drizzle-kit generate
```

Review the generated SQL migration file to ensure it only adds the new tables and columns.

Then apply:

```bash
bunx drizzle-kit push
```

- [ ] **Step 8: Commit**

```bash
git add src/lib/db/schema.ts drizzle/
git commit -m "feat: add billing schema tables (plans, orgSubscriptions, orgBalance, orgTransactions)"
```

---

### Task 2: Add `canManagePlans` Permission

**Files:**
- Modify: `src/lib/admin-auth.ts`

- [ ] **Step 1: Add `canManagePlans` to `AdminPermissions` type and `ALL_PERMISSIONS`**

In `src/lib/admin-auth.ts`, add `canManagePlans: boolean` to the `AdminPermissions` type, and add `canManagePlans: true` to the `ALL_PERMISSIONS` constant.

Also add `canManagePlans: !!admin.canManagePlans` in the `getAdminPermissions` function where individual permissions are mapped.

- [ ] **Step 2: Commit**

```bash
git add src/lib/admin-auth.ts
git commit -m "feat: add canManagePlans admin permission"
```

---

### Task 3: Billing Service — Core Functions

**Files:**
- Create: `src/lib/billing/service.ts`

- [ ] **Step 1: Create billing service with `getOrgForUser()`**

Create `src/lib/billing/service.ts`:

```typescript
import { db } from "@/lib/db";
import { orgMembers, orgBalance, orgTransactions } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";

/**
 * Get the org ID for a user (via org_members binding).
 * Returns null if user has no org binding.
 */
export async function getOrgForUser(userId: string): Promise<string | null> {
  const [binding] = await db
    .select({ orgId: orgMembers.orgId })
    .from(orgMembers)
    .where(eq(orgMembers.userId, userId));
  return binding?.orgId ?? null;
}

/**
 * Check if an org has sufficient balance (quotaBalance + balance > 0).
 * Returns { allowed: true, orgId } or { allowed: false, orgId }.
 */
export async function checkBalance(orgId: string): Promise<{
  allowed: boolean;
  orgId: string;
}> {
  const [bal] = await db
    .select({
      balance: orgBalance.balance,
      quotaBalance: orgBalance.quotaBalance,
    })
    .from(orgBalance)
    .where(eq(orgBalance.orgId, orgId));

  if (!bal) {
    // No balance record = no subscription/recharge yet → disallow
    return { allowed: false, orgId };
  }

  const total =
    parseFloat(bal.quotaBalance as string) +
    parseFloat(bal.balance as string);

  return { allowed: total > 0, orgId };
}

/**
 * Deduct AI usage cost from org balance.
 * Deducts from quotaBalance first, then from balance.
 * Records a transaction.
 */
export async function deductCost(params: {
  orgId: string;
  cost: number;
  userId: string;
  description: string;
}): Promise<void> {
  if (params.cost <= 0) return;

  const { orgId, cost, userId, description } = params;

  // Use a transaction to ensure atomicity
  await db.transaction(async (tx) => {
    // Lock the balance row
    const [bal] = await tx
      .select({
        balance: orgBalance.balance,
        quotaBalance: orgBalance.quotaBalance,
      })
      .from(orgBalance)
      .where(eq(orgBalance.orgId, orgId))
      .for("update");

    if (!bal) return; // No balance record, skip

    const currentQuota = parseFloat(bal.quotaBalance as string);
    const currentBalance = parseFloat(bal.balance as string);
    const totalBefore = currentQuota + currentBalance;

    let newQuota = currentQuota;
    let newBalance = currentBalance;

    // Deduct from quota first
    if (currentQuota >= cost) {
      newQuota = currentQuota - cost;
    } else {
      // Quota insufficient, use what's left then deduct from balance
      const remaining = cost - currentQuota;
      newQuota = 0;
      newBalance = currentBalance - remaining;
    }

    const totalAfter = newQuota + newBalance;

    // Update balance
    await tx
      .update(orgBalance)
      .set({
        quotaBalance: String(newQuota),
        balance: String(newBalance),
        updatedAt: new Date(),
      })
      .where(eq(orgBalance.orgId, orgId));

    // Record transaction
    await tx.insert(orgTransactions).values({
      orgId,
      type: "consume",
      amount: String(-cost),
      balanceBefore: String(totalBefore),
      balanceAfter: String(totalAfter),
      description,
      paymentMethod: "system",
      operatorUserId: userId,
    });
  });
}
```

- [ ] **Step 2: Commit**

```bash
git add src/lib/billing/service.ts
git commit -m "feat: add billing service with balance check and cost deduction"
```

---

### Task 4: Integrate Billing into AI Usage Flow

**Files:**
- Modify: `src/lib/ai/usage-logger.ts`
- Modify: `src/app/api/chat/route.ts`
- Modify: `src/app/api/skills/generate/route.ts`

- [ ] **Step 1: Extend `logGatewayUsage` to accept and store `orgId`, and call `deductCost`**

Modify `src/lib/ai/usage-logger.ts`:

1. Add `orgId?: string | null` to the params type
2. Include `orgId: params.orgId ?? null` in the insert values
3. After successful insert, call `deductCost` if orgId and cost exist:

```typescript
import { deductCost } from "@/lib/billing/service";

// ... inside logGatewayUsage, after the db.insert:

    if (params.orgId && params.totalGatewayCost > 0) {
      try {
        await deductCost({
          orgId: params.orgId,
          cost: params.totalGatewayCost,
          userId: params.userId,
          description: `AI调用: ${params.model}`,
        });
      } catch (err) {
        console.error("[usage-logger] Failed to deduct cost:", err);
      }
    }
```

- [ ] **Step 2: Add balance check and orgId to chat route**

Modify `src/app/api/chat/route.ts`:

1. Import `getOrgForUser` and `checkBalance` from `@/lib/billing/service`
2. After getting the user, look up their org and check balance:

```typescript
  // Check billing
  const orgId = await getOrgForUser(user.id);
  if (orgId) {
    const { allowed } = await checkBalance(orgId);
    if (!allowed) {
      return new Response(
        JSON.stringify({ error: "余额不足，请充值后再使用" }),
        { status: 402, headers: { "Content-Type": "application/json" } }
      );
    }
  }
```

3. Pass `orgId` to `logGatewayUsage` in the `onFinish` callback:

```typescript
  await logGatewayUsage({
    userId: user.id,
    orgId,       // ← add this
    source: "chat",
    // ... rest unchanged
  });
```

- [ ] **Step 3: Add same balance check and orgId to skill-generate route**

Apply the same pattern to `src/app/api/skills/generate/route.ts`:
- Import billing functions
- Check balance before AI call
- Pass `orgId` to `logGatewayUsage`

- [ ] **Step 4: Verify build passes**

```bash
bun run build
```

- [ ] **Step 5: Commit**

```bash
git add src/lib/ai/usage-logger.ts src/app/api/chat/route.ts src/app/api/skills/generate/route.ts
git commit -m "feat: integrate billing check and cost deduction into AI usage flow"
```

---

## Chunk 2: Admin & Org Account APIs

### Task 5: Plan Management Admin APIs

**Files:**
- Create: `src/app/api/admin/plans/route.ts`
- Create: `src/app/api/admin/plans/[id]/route.ts`

- [ ] **Step 1: Create GET/POST for plans list and creation**

Create `src/app/api/admin/plans/route.ts`:

```typescript
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { plans } from "@/lib/db/schema";
import { requirePermission } from "@/lib/admin-auth";
import { desc } from "drizzle-orm";

export async function GET() {
  const admin = await requirePermission("canManagePlans");
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const list = await db
    .select()
    .from(plans)
    .orderBy(plans.sortOrder, desc(plans.createdAt));

  return NextResponse.json({ list });
}

export async function POST(req: NextRequest) {
  const admin = await requirePermission("canManagePlans");
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const { name, description, monthlyPrice, yearlyPrice, monthlyQuota, sortOrder } = body;

  if (!name || monthlyPrice == null || yearlyPrice == null || monthlyQuota == null) {
    return NextResponse.json({ error: "缺少必填字段" }, { status: 400 });
  }

  const [inserted] = await db.insert(plans).values({
    name,
    description: description ?? null,
    monthlyPrice: String(monthlyPrice),
    yearlyPrice: String(yearlyPrice),
    monthlyQuota: String(monthlyQuota),
    sortOrder: sortOrder ?? 0,
  }).$returningId();

  return NextResponse.json({ id: inserted.id }, { status: 201 });
}
```

- [ ] **Step 2: Create PUT for plan update and archive**

Create `src/app/api/admin/plans/[id]/route.ts`:

```typescript
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { plans } from "@/lib/db/schema";
import { requirePermission } from "@/lib/admin-auth";
import { eq } from "drizzle-orm";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requirePermission("canManagePlans");
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const body = await req.json();

  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (body.name !== undefined) updates.name = body.name;
  if (body.description !== undefined) updates.description = body.description;
  if (body.monthlyPrice !== undefined) updates.monthlyPrice = String(body.monthlyPrice);
  if (body.yearlyPrice !== undefined) updates.yearlyPrice = String(body.yearlyPrice);
  if (body.monthlyQuota !== undefined) updates.monthlyQuota = String(body.monthlyQuota);
  if (body.status !== undefined) updates.status = body.status;
  if (body.sortOrder !== undefined) updates.sortOrder = body.sortOrder;

  await db.update(plans).set(updates).where(eq(plans.id, id));

  return NextResponse.json({ ok: true });
}
```

- [ ] **Step 3: Commit**

```bash
git add src/app/api/admin/plans/
git commit -m "feat: add admin plan management APIs (CRUD)"
```

---

### Task 6: Admin Balance Adjustment API

**Files:**
- Create: `src/app/api/admin/orgs/[id]/adjust-balance/route.ts`

- [ ] **Step 1: Create admin balance adjustment endpoint**

Create `src/app/api/admin/orgs/[id]/adjust-balance/route.ts`:

```typescript
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { orgBalance, orgTransactions } from "@/lib/db/schema";
import { requirePermission } from "@/lib/admin-auth";
import { eq } from "drizzle-orm";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requirePermission("canManageOrgs");
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id: orgId } = await params;
  const { amount, description } = await req.json();

  if (amount == null || !description) {
    return NextResponse.json({ error: "缺少金额或说明" }, { status: 400 });
  }

  await db.transaction(async (tx) => {
    // Get or create balance record
    let [bal] = await tx
      .select()
      .from(orgBalance)
      .where(eq(orgBalance.orgId, orgId))
      .for("update");

    if (!bal) {
      await tx.insert(orgBalance).values({ orgId });
      [bal] = await tx
        .select()
        .from(orgBalance)
        .where(eq(orgBalance.orgId, orgId));
    }

    const currentBalance = parseFloat(bal.balance as string);
    const newBalance = currentBalance + parseFloat(amount);

    await tx
      .update(orgBalance)
      .set({ balance: String(newBalance), updatedAt: new Date() })
      .where(eq(orgBalance.orgId, orgId));

    await tx.insert(orgTransactions).values({
      orgId,
      type: "system",
      amount: String(amount),
      balanceBefore: String(currentBalance),
      balanceAfter: String(newBalance),
      description,
      paymentMethod: "system",
      operatorUserId: admin.id,
    });
  });

  return NextResponse.json({ ok: true });
}
```

- [ ] **Step 2: Commit**

```bash
git add "src/app/api/admin/orgs/[id]/adjust-balance/"
git commit -m "feat: add admin balance adjustment API"
```

---

### Task 7: Org Account & Transaction APIs

**Files:**
- Create: `src/app/api/orgs/[id]/account/route.ts`
- Create: `src/app/api/orgs/[id]/transactions/route.ts`

- [ ] **Step 1: Create org account info endpoint**

Create `src/app/api/orgs/[id]/account/route.ts`:

```typescript
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  orgBalance,
  orgSubscriptions,
  plans,
  orgMembers,
} from "@/lib/db/schema";
import { getUser } from "@/lib/auth-server";
import { eq, and } from "drizzle-orm";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: orgId } = await params;

  // Verify user belongs to this org
  const [binding] = await db
    .select()
    .from(orgMembers)
    .where(eq(orgMembers.orgId, orgId));

  // Any user in the org can view account info (read-only)
  const [userBinding] = await db
    .select()
    .from(orgMembers)
    .where(and(eq(orgMembers.orgId, orgId), eq(orgMembers.userId, user.id)));

  if (!userBinding) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Get balance
  const [bal] = await db
    .select()
    .from(orgBalance)
    .where(eq(orgBalance.orgId, orgId));

  // Get active subscription with plan details
  const [sub] = await db
    .select({
      id: orgSubscriptions.id,
      cycle: orgSubscriptions.cycle,
      startDate: orgSubscriptions.startDate,
      endDate: orgSubscriptions.endDate,
      status: orgSubscriptions.status,
      planName: plans.name,
      monthlyQuota: plans.monthlyQuota,
    })
    .from(orgSubscriptions)
    .innerJoin(plans, eq(orgSubscriptions.planId, plans.id))
    .where(
      and(
        eq(orgSubscriptions.orgId, orgId),
        eq(orgSubscriptions.status, "active")
      )
    );

  return NextResponse.json({
    balance: bal?.balance ?? "0",
    quotaBalance: bal?.quotaBalance ?? "0",
    quotaResetAt: bal?.quotaResetAt?.toISOString() ?? null,
    subscription: sub
      ? {
          id: sub.id,
          planName: sub.planName,
          cycle: sub.cycle,
          startDate: sub.startDate.toISOString(),
          endDate: sub.endDate.toISOString(),
          status: sub.status,
          monthlyQuota: sub.monthlyQuota,
        }
      : null,
  });
}
```

- [ ] **Step 2: Create org transactions list endpoint**

Create `src/app/api/orgs/[id]/transactions/route.ts`:

```typescript
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { orgTransactions, orgMembers } from "@/lib/db/schema";
import { getUser } from "@/lib/auth-server";
import { eq, and, desc, count } from "drizzle-orm";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: orgId } = await params;

  // Verify user belongs to this org
  const [userBinding] = await db
    .select()
    .from(orgMembers)
    .where(and(eq(orgMembers.orgId, orgId), eq(orgMembers.userId, user.id)));

  if (!userBinding) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const page = Math.max(1, Number(req.nextUrl.searchParams.get("page")) || 1);
  const pageSize = Math.min(
    100,
    Math.max(1, Number(req.nextUrl.searchParams.get("pageSize")) || 20)
  );
  const offset = (page - 1) * pageSize;

  const [{ total }] = await db
    .select({ total: count() })
    .from(orgTransactions)
    .where(eq(orgTransactions.orgId, orgId));

  const list = await db
    .select()
    .from(orgTransactions)
    .where(eq(orgTransactions.orgId, orgId))
    .orderBy(desc(orgTransactions.createdAt))
    .limit(pageSize)
    .offset(offset);

  return NextResponse.json({
    list,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  });
}
```

- [ ] **Step 3: Commit**

```bash
git add "src/app/api/orgs/[id]/account/" "src/app/api/orgs/[id]/transactions/"
git commit -m "feat: add org account and transaction APIs"
```

---

### Task 8: Quota Reset Function

**Files:**
- Create: `src/lib/billing/quota-reset.ts`

- [ ] **Step 1: Create quota reset function**

Create `src/lib/billing/quota-reset.ts`:

```typescript
import { db } from "@/lib/db";
import { orgBalance, orgSubscriptions, plans } from "@/lib/db/schema";
import { eq, and, lte, sql } from "drizzle-orm";

/**
 * Reset monthly quotas for orgs whose quotaResetAt has passed
 * and whose subscription is still active.
 * Intended to be called by a cron job (e.g. daily).
 */
export async function resetExpiredQuotas(): Promise<number> {
  const now = new Date();

  // Find orgs with expired quota that have active subscriptions
  const rows = await db
    .select({
      orgId: orgBalance.orgId,
      monthlyQuota: plans.monthlyQuota,
    })
    .from(orgBalance)
    .innerJoin(
      orgSubscriptions,
      and(
        eq(orgBalance.orgId, orgSubscriptions.orgId),
        eq(orgSubscriptions.status, "active")
      )
    )
    .innerJoin(plans, eq(orgSubscriptions.planId, plans.id))
    .where(lte(orgBalance.quotaResetAt, now));

  let resetCount = 0;

  for (const row of rows) {
    // Calculate next reset date (one month from now)
    const nextReset = new Date(now);
    nextReset.setMonth(nextReset.getMonth() + 1);

    await db
      .update(orgBalance)
      .set({
        quotaBalance: row.monthlyQuota,
        quotaResetAt: nextReset,
        updatedAt: now,
      })
      .where(eq(orgBalance.orgId, row.orgId));

    resetCount++;
  }

  return resetCount;
}
```

- [ ] **Step 2: Commit**

```bash
git add src/lib/billing/quota-reset.ts
git commit -m "feat: add monthly quota reset function for cron"
```

---

### Task 9: Extend Admin Org List with Billing Info

**Files:**
- Modify: `src/app/api/admin/orgs/route.ts` (if exists, check first)

- [ ] **Step 1: Check if admin orgs API exists and extend it**

Look at the existing admin orgs management API. If it returns org list, add billing columns (balance, quotaBalance, subscription plan name, endDate) via LEFT JOIN on `orgBalance` and `orgSubscriptions`/`plans`.

If the API doesn't exist yet, this step is skipped — it will be added with the admin UI.

- [ ] **Step 2: Commit if changes were made**

```bash
git add src/app/api/admin/
git commit -m "feat: extend admin org list with billing info"
```

---

### Task 10: Build Verification & Final Commit

- [ ] **Step 1: Run build**

```bash
bun run build
```

Fix any type errors or import issues.

- [ ] **Step 2: Grep for any missed references**

Search for any remaining `inviteCodes` or old naming that might have been introduced:

```bash
grep -r "inviteCodes\b" src/ --include="*.ts" --include="*.tsx" || echo "Clean"
```

- [ ] **Step 3: Final commit if any fixes**

```bash
git add -A
git commit -m "fix: resolve build issues in billing integration"
```
