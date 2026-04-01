# Alipay Recharge Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Alipay PC cashier recharge for org balance so org owners/admins can top up balance from the org account page and have successful payments auto-credit via async callback.

**Architecture:** Reuse the existing billing tables and org account page, add a small Alipay adapter under `src/lib/payment`, then wire three new billing/payment APIs: create recharge order, receive Alipay notify callback, and query recharge order status. Keep the first version deliberately narrow: fixed recharge amounts, Alipay only, callback-driven auto-credit, no subscription checkout reuse yet.

**Tech Stack:** Next.js App Router, TypeScript, Drizzle ORM, MySQL, Bun, Playwright, Alipay page pay integration

---

## File Structure

### New files

- `src/lib/payment/alipay.ts`
  - Encapsulate Alipay page-pay URL generation, callback field parsing, and signature verification.
- `src/lib/billing/recharge.ts`
  - Centralize recharge constants, permission checks, order creation helpers, and callback settlement transaction logic.
- `src/app/api/billing/recharge-orders/route.ts`
  - Create recharge order and return Alipay redirect URL.
- `src/app/api/billing/recharge-orders/[id]/route.ts`
  - Return recharge order status for post-payment polling.
- `src/app/api/payment/alipay/notify/route.ts`
  - Receive async callback and settle recharge.
- `e2e/org-account-recharge.spec.ts`
  - Cover org-account recharge UI and protected access behavior.

### Modified files

- `src/app/console/org-account/page.tsx`
  - Expand page access from owner-only to owner/admin.
- `src/components/org-account/org-account-dashboard.tsx`
  - Add fixed-amount recharge UI, order creation flow, redirect handling, polling, and success/error refresh.
- `src/lib/db/schema.ts`
  - Only if current `payment_orders` export is missing fields required by the plan or needs metadata typing adjustments.
- `src/app/api/orgs/[id]/account/route.ts`
  - Only if response needs light augmentation for org role or refreshed payment-related fields.

### Existing files to read while implementing

- `docs/superpowers/specs/2026-03-18-alipay-recharge-design.md`
- `src/lib/billing/service.ts`
- `src/app/api/orgs/[id]/account/route.ts`
- `src/app/api/orgs/[id]/transactions/route.ts`
- `src/components/org-account/org-account-dashboard.tsx`

---

### Task 1: Lock the Billing and Permission Surface

**Files:**
- Create: `src/lib/billing/recharge.ts`
- Modify: `src/app/console/org-account/page.tsx`
- Read: `src/lib/db/schema.ts`

- [ ] **Step 1: Add recharge constants and org-role helper**

Create `src/lib/billing/recharge.ts` with:
- `ALLOWED_RECHARGE_AMOUNTS = [100, 500, 1000, 5000] as const`
- a helper to validate fixed amounts
- a helper to load org membership and require `owner` or `admin`
- a helper to format recharge descriptions consistently

- [ ] **Step 2: Update org-account page access**

Modify `src/app/console/org-account/page.tsx` so both `owner` and `admin` can access the page.

Expected code shape:

```ts
if (binding?.role !== "owner" && binding?.role !== "admin") {
  redirect("/console");
}
```

- [ ] **Step 3: Verify type compatibility with current schema**

Inspect the existing `paymentOrders` schema export in `src/lib/db/schema.ts` and confirm it already exposes:
- `id`
- `orgId`
- `type`
- `amount`
- `status`
- `paymentMethod`
- `tradeNo`
- `metadata`
- `paidAt`

If any field is missing from the TypeScript schema, add it before continuing.

- [ ] **Step 4: Run type/lint sanity check for touched files**

Run: `bun run lint src/app/console/org-account/page.tsx src/lib/billing/recharge.ts`

Expected: no ESLint errors in touched files.

- [ ] **Step 5: Commit**

```bash
git add src/app/console/org-account/page.tsx src/lib/billing/recharge.ts src/lib/db/schema.ts
git commit -m "feat: prepare org recharge permissions and constants"
```

---

### Task 2: Add the Alipay Adapter

**Files:**
- Create: `src/lib/payment/alipay.ts`
- Read: `docs/superpowers/specs/2026-03-18-alipay-recharge-design.md`

- [ ] **Step 1: Write the adapter contract**

Create `src/lib/payment/alipay.ts` with exported helpers for:
- building page-pay redirect URL
- verifying callback signatures
- normalizing notify payload

Keep the module narrow; do not mix DB logic into it.

- [ ] **Step 2: Implement environment validation**

Add a small config loader that reads:
- `ALIPAY_APP_ID`
- `ALIPAY_PRIVATE_KEY`
- `ALIPAY_PUBLIC_KEY`
- `ALIPAY_GATEWAY_URL`
- `ALIPAY_NOTIFY_URL`
- `ALIPAY_RETURN_URL`

Throw a clear error when required config is missing.

- [ ] **Step 3: Implement page-pay URL generation**

Expose a helper like:

```ts
createAlipayPagePayUrl({
  outTradeNo,
  amount,
  subject,
})
```

Return a redirect URL string ready for the frontend to navigate to.

- [ ] **Step 4: Implement notify verification**

Expose a helper like:

```ts
verifyAndParseAlipayNotify(formData: Record<string, string>)
```

It should:
- verify signature
- ensure trade status indicates success
- return normalized values:
  - `outTradeNo`
  - `tradeNo`
  - `amount`
  - `paidAt`

- [ ] **Step 5: Lint the adapter**

Run: `bun run lint src/lib/payment/alipay.ts`

Expected: no ESLint errors.

- [ ] **Step 6: Commit**

```bash
git add src/lib/payment/alipay.ts
git commit -m "feat: add alipay page pay adapter"
```

---

### Task 3: Build Recharge Order Creation API

**Files:**
- Create: `src/app/api/billing/recharge-orders/route.ts`
- Modify: `src/lib/billing/recharge.ts`
- Read: `src/lib/auth-server.ts`
- Read: `src/lib/db/schema.ts`

- [ ] **Step 1: Implement failing-path logic first**

In `src/app/api/billing/recharge-orders/route.ts`, handle and return:
- `401` when unauthenticated
- `403` when user is not org `owner/admin`
- `400` when amount is not in the fixed set

- [ ] **Step 2: Add order creation helper in billing layer**

In `src/lib/billing/recharge.ts`, add a helper that:
- loads the caller’s org membership
- creates `payment_orders` with:
  - `type = "recharge"`
  - `paymentMethod = "alipay"`
  - `status = "pending"`
  - `amount`
  - `metadata` including `createdBy`

- [ ] **Step 3: Generate the Alipay payment URL**

Wire the route to call the Alipay adapter and return:

```json
{
  "orderId": "<payment-order-id>",
  "paymentUrl": "<alipay-url>"
}
```

- [ ] **Step 4: Verify the route shape manually**

Run the dev server if needed, then exercise the route with a logged-in session or by code inspection plus lint.

At minimum run:

```bash
bun run lint src/app/api/billing/recharge-orders/route.ts src/lib/billing/recharge.ts
```

- [ ] **Step 5: Commit**

```bash
git add src/app/api/billing/recharge-orders/route.ts src/lib/billing/recharge.ts
git commit -m "feat: add recharge order creation api"
```

---

### Task 4: Build Callback Settlement and Status Query APIs

**Files:**
- Create: `src/app/api/payment/alipay/notify/route.ts`
- Create: `src/app/api/billing/recharge-orders/[id]/route.ts`
- Modify: `src/lib/billing/recharge.ts`

- [ ] **Step 1: Add settlement helper in billing layer**

In `src/lib/billing/recharge.ts`, add a transaction-based settlement helper that:
- looks up the pending order by internal order id / merchant order id
- verifies `type = recharge` and `paymentMethod = alipay`
- exits safely when already paid
- updates `payment_orders`
- increments `org_balance.balance`
- inserts `org_transactions(type = recharge)`

- [ ] **Step 2: Implement the Alipay notify route**

In `src/app/api/payment/alipay/notify/route.ts`:
- parse form-encoded callback fields
- call adapter verification
- call settlement helper
- return the success body Alipay expects

- [ ] **Step 3: Implement the recharge-order status route**

In `src/app/api/billing/recharge-orders/[id]/route.ts`:
- require auth
- require org `owner/admin`
- verify the order belongs to the same org
- return `id`, `status`, and `paidAt`

- [ ] **Step 4: Verify idempotency paths by inspection**

Specifically confirm the settlement helper:
- only credits balance when order status is still `pending`
- does not duplicate transaction rows on repeated callbacks

- [ ] **Step 5: Run lint on the new APIs**

Run:

```bash
bun run lint src/app/api/payment/alipay/notify/route.ts src/app/api/billing/recharge-orders/[id]/route.ts src/lib/billing/recharge.ts
```

Expected: no ESLint errors.

- [ ] **Step 6: Commit**

```bash
git add src/app/api/payment/alipay/notify/route.ts src/app/api/billing/recharge-orders/[id]/route.ts src/lib/billing/recharge.ts
git commit -m "feat: settle alipay recharge callbacks"
```

---

### Task 5: Add Recharge UI to the Org Account Page

**Files:**
- Modify: `src/components/org-account/org-account-dashboard.tsx`
- Read: `src/app/api/orgs/[id]/account/route.ts`
- Read: `src/app/api/orgs/[id]/transactions/route.ts`

- [ ] **Step 1: Add fixed recharge amount UI**

Update `src/components/org-account/org-account-dashboard.tsx` to render:
- fixed amount buttons for `100 / 500 / 1000 / 5000`
- a clear “支付宝充值” action
- loading state while creating an order

- [ ] **Step 2: Add create-order client flow**

When the user clicks a fixed amount:
- `POST` to `/api/billing/recharge-orders`
- handle non-200 responses with user-visible error text
- redirect the browser to the returned `paymentUrl`

- [ ] **Step 3: Add return/polling flow**

When the user lands back on the org account page after payment:
- inspect query params for a recharge order id if present
- poll `/api/billing/recharge-orders/[id]`
- when status becomes `paid`, refetch:
  - `/api/orgs/${orgId}/account`
  - `/api/orgs/${orgId}/transactions?pageSize=10`

- [ ] **Step 4: Add user feedback states**

Show concise status text for:
- creating order
- payment processing
- payment success
- payment cancelled or failed

Keep the UI in the existing card style; do not introduce a separate result page in v1.

- [ ] **Step 5: Run lint on the component**

Run: `bun run lint src/components/org-account/org-account-dashboard.tsx`

Expected: no ESLint errors.

- [ ] **Step 6: Commit**

```bash
git add src/components/org-account/org-account-dashboard.tsx
git commit -m "feat: add org account alipay recharge ui"
```

---

### Task 6: Verify the End-to-End Flow

**Files:**
- Create: `e2e/org-account-recharge.spec.ts`
- Modify: `docs/superpowers/specs/2026-03-18-alipay-recharge-design.md` only if implementation forced a spec correction

- [ ] **Step 1: Add a focused Playwright spec for org-account recharge entry**

Cover at least:
- owner/admin can see recharge entry
- non-owner/non-admin cannot access org account page
- fixed amount options are rendered

If full real Alipay checkout is not automatable in local/dev, keep the browser assertions focused on your UI and mock/stub the backend where practical.

- [ ] **Step 2: Add manual verification checklist comments to the test or plan**

Document manual validation steps for:
- successful callback settlement
- duplicate callback no-op
- refreshed balance and transaction visibility

- [ ] **Step 3: Run lint**

Run: `bun run lint e2e/org-account-recharge.spec.ts`

Expected: no ESLint errors.

- [ ] **Step 4: Run targeted e2e coverage**

Run:

```bash
bunx playwright test e2e/org-account-recharge.spec.ts
```

Expected:
- page access assertions pass
- recharge UI assertions pass

- [ ] **Step 5: Run full regression checks that matter for touched areas**

Run:

```bash
bun run lint
bunx playwright test e2e/dashboard.spec.ts
```

Expected:
- lint passes
- dashboard / org-account related regressions do not appear

- [ ] **Step 6: Commit**

```bash
git add e2e/org-account-recharge.spec.ts
git commit -m "test: cover org account recharge flow"
```

---

### Task 7: Final Integration and Release Readiness

**Files:**
- Modify: `.env.development` only if local testing needs documented placeholders
- Read: `docs/superpowers/specs/2026-03-18-alipay-recharge-design.md`

- [ ] **Step 1: Validate environment variable wiring**

Confirm the implementation reads:
- `ALIPAY_APP_ID`
- `ALIPAY_PRIVATE_KEY`
- `ALIPAY_PUBLIC_KEY`
- `ALIPAY_GATEWAY_URL`
- `ALIPAY_NOTIFY_URL`
- `ALIPAY_RETURN_URL`

Do not hardcode sandbox or production credentials in code.

- [ ] **Step 2: Manual callback dry run**

Using a real or stubbed notify payload, verify:
- a pending recharge order settles to paid
- org balance increases once
- transaction row is inserted once

- [ ] **Step 3: Final regression pass**

Run:

```bash
bun run lint
```

If feasible in the environment, also run the targeted Playwright spec again.

- [ ] **Step 4: Final commit**

```bash
git add src/app/api/billing/recharge-orders src/app/api/payment/alipay src/components/org-account/org-account-dashboard.tsx src/lib/payment/alipay.ts src/lib/billing/recharge.ts e2e/org-account-recharge.spec.ts
git commit -m "feat: add alipay org balance recharge"
```

---

## Notes for the Implementer

- Keep v1 intentionally narrow: do not generalize into subscription checkout or WeChat abstractions unless implementation forces a tiny shared helper.
- Prefer transaction safety over cleverness in callback handling.
- Reuse the existing org account data fetches instead of inventing a parallel client store.
- The current org-account page already exposes sensitive billing data, so expanding access from owner-only to owner/admin is part of this feature, not a side refactor.
- If the repo lacks workable payment test fixtures, favor route-level correctness plus Playwright coverage for page gating and UI states, then document the remaining manual callback verification.
