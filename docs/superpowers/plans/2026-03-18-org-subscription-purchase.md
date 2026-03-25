# 企业套餐自助开通首版 Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build self-serve org subscription purchase in `/console/org-account` so org `owner/admin` users can buy active plans via Alipay and have the subscription switch settle automatically after payment success.

**Architecture:** Reuse the existing billing schema and Alipay callback entrypoint, but extract subscription settlement into a shared billing service so admin-assigned subscriptions and self-serve paid subscriptions converge on one core path. Payment orders with `type = subscription` will drive the callback flow, while the org account page gains plan list rendering, order creation, and paid-status polling.

**Tech Stack:** Next.js App Router, Bun, TypeScript, Drizzle ORM, MySQL, date-fns, Alipay SDK

---

## File Structure

- Modify: `src/lib/db/schema.ts`
  - Confirm `payment_orders.metadata` shape is sufficient for subscription orders and keep schema comments aligned with actual usage.
- Create: `src/lib/billing/subscription.ts`
  - Shared subscription billing service for membership checks, plan lookup, subscription order creation, remaining-value calculation, status lookup, and settlement.
- Modify: `src/app/api/admin/orgs/[id]/subscribe/route.ts`
  - Replace inline subscription mutation logic with calls into the shared service.
- Create: `src/app/api/billing/subscription-orders/route.ts`
  - Create paid subscription orders for org `owner/admin`.
- Create: `src/app/api/billing/subscription-orders/[id]/route.ts`
  - Return order status for frontend polling.
- Modify: `src/app/api/payment/alipay/notify/route.ts`
  - Dispatch settlement by `payment_orders.type` so recharge and subscription share the notify entrypoint.
- Modify: `src/app/api/orgs/[id]/account/route.ts`
  - Return active plan choices and enough current-subscription detail to drive the purchase UI.
- Modify: `src/components/org-account/org-account-dashboard.tsx`
  - Add plan purchase UI, switch confirmation, subscription-order polling, and success/error messaging.
- Test: `src/lib/billing/subscription.test.ts` or `src/lib/billing/__tests__/subscription.test.ts`
  - Cover remaining-value math and settlement branching.

### Task 1: Extract Shared Subscription Billing Service

**Files:**
- Create: `src/lib/billing/subscription.ts`
- Modify: `src/app/api/admin/orgs/[id]/subscribe/route.ts`
- Test: `src/lib/billing/subscription.test.ts`

- [ ] **Step 1: Write failing tests for settlement helpers**

Create tests for:
- remaining-value math for monthly and yearly plans
- subscription switch with no existing plan
- subscription switch with an active plan that should refund balance
- idempotent settlement when order is already `paid`

Example skeleton:

```ts
it("refunds remaining value before activating the new plan", async () => {
  const result = calculateRemainingSubscriptionValue({
    price: "300.00",
    cycle: "monthly",
    now: new Date("2026-03-18T00:00:00Z"),
    endDate: new Date("2026-03-28T00:00:00Z"),
  });

  expect(result).toEqual("100.00");
});
```

- [ ] **Step 2: Run the targeted test file to verify failure**

Run: `bun test src/lib/billing/subscription.test.ts`

Expected: FAIL because the new billing service does not exist yet.

- [ ] **Step 3: Implement the shared service**

Add focused exports in `src/lib/billing/subscription.ts`:
- `getSubscriptionMembership(userId)`
- `canManageSubscription(role)`
- `listActivePlans()`
- `createSubscriptionOrder({ orgId, planId, userId })`
- `getSubscriptionOrderForUser({ orderId, userId })`
- `calculateRemainingSubscriptionValue(...)`
- `assignOrgSubscription(...)`
- `settleSubscriptionOrder(...)`

Implementation requirements:
- Reuse one transaction for old-subscription expiry, refund credit, new subscription insert, quota reset, transaction inserts, and `payment_orders` update.
- Use `payment_orders.metadata.planId` and creator metadata instead of trusting callback params.
- Treat same-plan repurchase exactly like switch-on-pay for this version.
- Use `monthlyPrice` for monthly cycle and `yearlyPrice` for yearly cycle.
- Set `quotaBalance` to the new plan’s `monthlyQuota` and `quotaResetAt` to `now + 1 month`.
- Insert a refund-like transaction when remaining value is positive.

- [ ] **Step 4: Refactor admin subscription route to use the shared service**

Update `src/app/api/admin/orgs/[id]/subscribe/route.ts` so the route:
- validates `planId` and `cycle`
- calls the shared assignment service
- keeps admin permission checks local
- removes duplicated direct Drizzle transaction logic from the route

- [ ] **Step 5: Run the tests again**

Run: `bun test src/lib/billing/subscription.test.ts`

Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/lib/billing/subscription.ts src/app/api/admin/orgs/[id]/subscribe/route.ts src/lib/billing/subscription.test.ts
git commit -m "feat: extract shared org subscription billing service"
```

### Task 2: Add Subscription Payment Order APIs

**Files:**
- Create: `src/app/api/billing/subscription-orders/route.ts`
- Create: `src/app/api/billing/subscription-orders/[id]/route.ts`
- Modify: `src/lib/payment/alipay.ts`
- Modify: `src/lib/billing/subscription.ts`

- [ ] **Step 1: Write failing route tests or request-level checks**

Cover:
- `owner/admin` can create a subscription order
- regular member gets `403`
- inactive or missing plan gets `400/404`
- order metadata stores `planId`
- status query only returns same-org manager-visible orders

If route tests are not yet set up in the repo, add focused service-level tests around `createSubscriptionOrder` and `getSubscriptionOrderForUser`.

- [ ] **Step 2: Run the targeted tests to verify failure**

Run: `bun test src/lib/billing/subscription.test.ts`

Expected: FAIL for missing order creation/status coverage.

- [ ] **Step 3: Implement order creation and lookup**

In `src/lib/billing/subscription.ts`:
- validate `plans.isActive = true`
- derive order amount from the plan record
- create `payment_orders` with:
  - `type = "subscription"`
  - `paymentMethod = "alipay"`
  - `status = "pending"`
  - metadata including `planId`, `cycle`, `createdBy`, and plan snapshot

In `src/app/api/billing/subscription-orders/route.ts`:
- require login
- load org membership
- reject non `owner/admin`
- call `assertAlipayConfig()`
- create order and generate `paymentUrl`
- set a distinct return query param such as `subscriptionOrderId`

In `src/app/api/billing/subscription-orders/[id]/route.ts`:
- return `{ id, status, paidAt }`
- scope results to the same org and org manager role

- [ ] **Step 4: Update Alipay payment URL helper only if needed**

Keep recharge flow unchanged. If the helper is too recharge-specific, generalize it minimally so callers can choose the return query key without duplicating SDK calls.

- [ ] **Step 5: Run tests**

Run: `bun test src/lib/billing/subscription.test.ts`

Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/lib/billing/subscription.ts src/app/api/billing/subscription-orders/route.ts src/app/api/billing/subscription-orders/[id]/route.ts src/lib/payment/alipay.ts src/lib/billing/subscription.test.ts
git commit -m "feat: add org subscription payment order APIs"
```

### Task 3: Route Alipay Notify Into Subscription Settlement

**Files:**
- Modify: `src/app/api/payment/alipay/notify/route.ts`
- Modify: `src/lib/billing/recharge.ts`
- Modify: `src/lib/billing/subscription.ts`
- Test: `src/lib/billing/subscription.test.ts`

- [ ] **Step 1: Add failing tests for notify dispatch behavior**

Cover:
- recharge orders still settle through recharge flow
- subscription orders settle through subscription flow
- already-paid orders remain idempotent
- amount mismatch rejects settlement

- [ ] **Step 2: Run tests to verify failure**

Run: `bun test src/lib/billing/subscription.test.ts`

Expected: FAIL because notify dispatch does not handle subscription orders yet.

- [ ] **Step 3: Implement order-type dispatch**

In `src/app/api/payment/alipay/notify/route.ts`:
- verify payload once
- fetch the `payment_orders` row by `outTradeNo`
- branch on `type`
- call `settleRechargeOrder(...)` for recharge
- call `settleSubscriptionOrder(...)` for subscription
- log unsupported order types clearly

Keep `success` / `failure` response semantics compatible with Alipay retry behavior.

- [ ] **Step 4: Add defensive logging**

Log enough context to debug production settlement without printing secrets:
- order id
- order type
- trade no
- reason for failure

- [ ] **Step 5: Run tests**

Run: `bun test src/lib/billing/subscription.test.ts`

Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/app/api/payment/alipay/notify/route.ts src/lib/billing/recharge.ts src/lib/billing/subscription.ts src/lib/billing/subscription.test.ts
git commit -m "feat: settle org subscriptions from alipay notify"
```

### Task 4: Expose Plan Choices in Org Account API

**Files:**
- Modify: `src/app/api/orgs/[id]/account/route.ts`
- Modify: `src/lib/billing/subscription.ts`

- [ ] **Step 1: Write a failing data-shape test or fixture assertion**

Verify the account payload includes:
- current subscription with `planId`
- active plans list with `id`, `name`, `monthlyPrice`, `yearlyPrice`, `monthlyQuota`
- any switch-related hint data needed by the UI

- [ ] **Step 2: Run the targeted test**

Run: `bun test src/lib/billing/subscription.test.ts`

Expected: FAIL until the account API shape is updated.

- [ ] **Step 3: Implement the API expansion**

Update `src/app/api/orgs/[id]/account/route.ts` to:
- keep existing org membership gate
- continue returning current balance and active subscription
- also return active plans for purchase selection
- include `planId` on the current subscription so the UI can mark the active plan

Keep the response backward-compatible for existing fields.

- [ ] **Step 4: Run tests**

Run: `bun test src/lib/billing/subscription.test.ts`

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/app/api/orgs/[id]/account/route.ts src/lib/billing/subscription.ts src/lib/billing/subscription.test.ts
git commit -m "feat: expose org subscription purchase data"
```

### Task 5: Build Org Account Subscription Purchase UI

**Files:**
- Modify: `src/components/org-account/org-account-dashboard.tsx`

- [ ] **Step 1: Add a failing UI-state checklist**

Document and verify these cases manually while developing:
- no current subscription, purchase button visible
- current subscription, active plan marked
- switching plan shows explicit confirmation
- pending payment shows processing state
- paid order refreshes account data and clears query params
- failed/cancelled order shows an error

- [ ] **Step 2: Implement minimal UI changes**

Extend the component to:
- read `subscriptionOrderId` from search params
- poll `/api/billing/subscription-orders/[id]`
- render active plans from the account payload
- display monthly/yearly pricing clearly
- disable the active plan purchase button
- ask for `window.confirm(...)` before switching from an existing plan
- create orders via `POST /api/billing/subscription-orders`
- redirect to the returned `paymentUrl`

Keep recharge UI intact and avoid duplicating fetch/polling code where small helpers can be shared.

- [ ] **Step 3: Manually verify the page**

Run: `bun dev`

Verify in browser:
- `/console/org-account` renders plan cards
- current plan is labeled
- clicking another plan triggers confirmation
- successful order creation redirects to Alipay

- [ ] **Step 4: Run lint on touched files**

Run: `bun run lint`

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/components/org-account/org-account-dashboard.tsx
git commit -m "feat: add org subscription purchase UI"
```

### Task 6: Final Verification

**Files:**
- Modify: any files needed to fix final verification issues

- [ ] **Step 1: Run targeted automated checks**

Run:

```bash
bun test src/lib/billing/subscription.test.ts
bun run lint
```

Expected: PASS

- [ ] **Step 2: Run production build**

Run: `bun run build`

Expected: PASS

- [ ] **Step 3: Perform end-to-end manual billing verification**

Verify:
- create a subscription order as org `owner/admin`
- pay through Alipay
- confirm `payment_orders.type = subscription` transitions to `paid`
- confirm old subscription is expired/switched
- confirm new subscription is active
- confirm `org_balance.balance` increased by the computed refund when switching
- confirm `org_balance.quotaBalance` equals the new plan’s monthly quota
- confirm `org_transactions` contains the subscription purchase record and, when applicable, the refund record

- [ ] **Step 4: Commit final fixes**

```bash
git add <touched-files>
git commit -m "fix: finalize org subscription purchase flow"
```
