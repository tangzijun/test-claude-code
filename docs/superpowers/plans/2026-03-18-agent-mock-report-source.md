# Agent Mock Report Source Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a mock daily-report source layer so the daily-report-review Agent can be triggered from a manager UI button and a test API, while chat, cron, and event flows all consume a shared provider abstraction.

**Architecture:** Introduce a small report-source boundary under `src/lib/agents/report-sources/` and make `mock` the only provider for now. Route all synthetic daily report generation through that boundary, then add a manager-only mock trigger API and a console action button that execute the existing Agent run pipeline as an `event` trigger.

**Tech Stack:** Next.js App Router, Bun, TypeScript, Drizzle ORM, bun:test, existing Agent domain services

---

## File Structure

- Create: `src/lib/agents/report-sources/types.ts`
  - Shared report-source interfaces and payload types.
- Create: `src/lib/agents/report-sources/mock.ts`
  - Default mock report generation and normalization helpers.
- Create: `src/lib/agents/report-sources/index.ts`
  - Provider resolver for the current `mock` source.
- Modify: `src/lib/agents/types.ts`
  - Reuse or align report record types if needed.
- Modify: `src/lib/agents/daily-report-review.test.ts`
  - Add test coverage for provider output, mock API helpers, and flow integration.
- Modify: `src/lib/agents/chat.ts`
  - Replace synthetic chat reports with provider-backed data.
- Modify: `src/app/api/cron/agents/daily-report/route.ts`
  - Replace inline sample reports with provider-backed data.
- Modify: `src/app/api/agents/hooks/dingtalk/daily-report/route.ts`
  - Optionally align event shaping through the same provider contract.
- Create: `src/app/api/agents/[id]/mock-daily-report/route.ts`
  - Manager-only mock trigger endpoint.
- Modify: `src/app/console/agents/[id]/page.tsx`
  - Add “模拟日报事件” action.
- Modify: `src/components/agents/agent-form.tsx` or create a small action component if needed
  - Only if extracting the trigger button improves clarity.

### Task 1: Add Report Source Types and Mock Provider

**Files:**
- Create: `src/lib/agents/report-sources/types.ts`
- Create: `src/lib/agents/report-sources/mock.ts`
- Create: `src/lib/agents/report-sources/index.ts`
- Test: `src/lib/agents/daily-report-review.test.ts`

- [ ] **Step 1: Write the failing tests for mock provider output**

Add tests covering:
- a default mock event report includes all required fields
- partial overrides merge correctly
- a mock daily report list returns stable records for cron usage

Example skeleton:

```ts
it("builds a default mock report event", () => {
  const provider = getAgentReportSource("mock");
  const report = provider.createEventReport({});

  expect(report.employeeId).toBeTruthy();
  expect(report.content).toContain("风险");
});
```

- [ ] **Step 2: Run the tests to verify failure**

Run: `bun test src/lib/agents/daily-report-review.test.ts`

Expected: FAIL because the report-source files do not exist yet.

- [ ] **Step 3: Implement report-source types**

Create `src/lib/agents/report-sources/types.ts` with:
- `MockDailyReportInput`
- `AgentReportSource`
- `AgentReportSourceName = "mock"`

Keep the interface minimal:
- `createEventReport(...)`
- `listReportsForDate(...)`
- `buildReportsFromChatQuery(...)`

- [ ] **Step 4: Implement the mock provider**

Create `src/lib/agents/report-sources/mock.ts` with:
- stable default mock employees/departments
- default daily report content with completion/risk/next-step wording
- merge logic for partial overrides

Avoid randomness so tests and screenshots stay stable.

- [ ] **Step 5: Add provider resolver**

Create `src/lib/agents/report-sources/index.ts` with:
- `getAgentReportSource(name?: "mock")`
- default return value `mock`

- [ ] **Step 6: Run the tests**

Run: `bun test src/lib/agents/daily-report-review.test.ts`

Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add src/lib/agents/report-sources src/lib/agents/daily-report-review.test.ts
git commit -m "feat: add mock agent report source"
```

### Task 2: Route Chat and Cron Through the Provider

**Files:**
- Modify: `src/lib/agents/chat.ts`
- Modify: `src/app/api/cron/agents/daily-report/route.ts`
- Modify: `src/app/api/agents/hooks/dingtalk/daily-report/route.ts`
- Test: `src/lib/agents/daily-report-review.test.ts`

- [ ] **Step 1: Extend tests for provider-backed execution**

Add tests covering:
- chat query builds reports via the provider instead of inline synthetic data
- cron batch generation pulls from provider-backed daily report lists
- event flow still preserves normalized event payloads

- [ ] **Step 2: Run the tests to verify failure**

Run: `bun test src/lib/agents/daily-report-review.test.ts`

Expected: FAIL because chat and cron still create reports inline.

- [ ] **Step 3: Update chat flow**

In `src/lib/agents/chat.ts`:
- remove inline synthetic report construction
- obtain the `mock` provider from the resolver
- use `buildReportsFromChatQuery(...)`

- [ ] **Step 4: Update cron flow**

In `src/app/api/cron/agents/daily-report/route.ts`:
- remove `buildScheduledSampleReports`
- resolve the provider and call `listReportsForDate(...)`

- [ ] **Step 5: Keep event flow aligned**

In `src/app/api/agents/hooks/dingtalk/daily-report/route.ts`:
- keep current normalized event behavior
- optionally use provider normalization only where it clarifies the interface
- do not overgeneralize DingTalk before real integration exists

- [ ] **Step 6: Run the tests**

Run: `bun test src/lib/agents/daily-report-review.test.ts`

Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add src/lib/agents/chat.ts src/app/api/cron/agents/daily-report/route.ts src/app/api/agents/hooks/dingtalk/daily-report/route.ts src/lib/agents/daily-report-review.test.ts
git commit -m "refactor: route agent report flows through provider"
```

### Task 3: Add Mock Trigger API

**Files:**
- Create: `src/app/api/agents/[id]/mock-daily-report/route.ts`
- Modify: `src/lib/agents/daily-report-review.test.ts`
- Reference: `src/lib/agents/service.ts`
- Reference: `src/lib/agents/runs.ts`

- [ ] **Step 1: Add failing tests for mock trigger behavior**

Cover:
- only managers can trigger mock daily reports
- empty body creates a default report
- partial body overrides selected fields
- paused or archived Agents are rejected

- [ ] **Step 2: Run the tests to verify failure**

Run: `bun test src/lib/agents/daily-report-review.test.ts`

Expected: FAIL because the mock trigger endpoint/helper does not exist yet.

- [ ] **Step 3: Implement the mock trigger route**

Create `src/app/api/agents/[id]/mock-daily-report/route.ts` with:
- current user lookup
- Agent permission lookup
- Agent status check
- provider-backed report generation
- `executePersistedDailyReportRun(...)` call using `triggerType: "event"`

Return:
- `runId`
- `summary`
- `reviewCount`
- `reportCount`

- [ ] **Step 4: Handle invalid payloads clearly**

Return:
- `401` for unauthenticated
- `403` for non-managers
- `404` for missing Agent
- `400` for invalid mock overrides
- `409` or `400` for paused/archived Agent

- [ ] **Step 5: Run the tests**

Run: `bun test src/lib/agents/daily-report-review.test.ts`

Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/app/api/agents/[id]/mock-daily-report/route.ts src/lib/agents/daily-report-review.test.ts
git commit -m "feat: add mock daily report trigger API"
```

### Task 4: Add Manager UI Trigger on the Agent Detail Page

**Files:**
- Modify: `src/app/console/agents/[id]/page.tsx`
- Optionally create: `src/components/agents/mock-daily-report-button.tsx`
- Test: manual verification

- [ ] **Step 1: Write a manual verification checklist**

Cover:
- managers see the mock trigger button
- non-managers do not see it
- clicking it creates a run successfully
- user can jump to run history after triggering

- [ ] **Step 2: Implement the UI action**

Add a manager-only “模拟日报事件” button near:
- “进入对话”
- “查看执行记录”

Use a small client component if needed for:
- loading state
- success/failure feedback
- redirect to `/console/agents/[id]/runs`

- [ ] **Step 3: Keep the page read-only for non-managers**

Do not surface the button to users without `canManage`.

- [ ] **Step 4: Run manual verification**

Run: `bun dev`

Verify:
- `/console/agents/[id]` shows the button for managers
- clicking it creates an `event` run
- `/console/agents/[id]/runs` shows the new run and reports

- [ ] **Step 5: Run lint**

Run: `bun run lint src/app/console/agents src/components/agents`

Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/app/console/agents/[id]/page.tsx src/components/agents
git commit -m "feat: add mock daily report trigger UI"
```

### Task 5: Final Verification

**Files:**
- Modify: any touched files needed to resolve verification issues

- [ ] **Step 1: Run targeted tests**

Run:

```bash
bun test src/lib/agents/daily-report-review.test.ts
```

Expected: PASS

- [ ] **Step 2: Run targeted lint**

Run:

```bash
bun run lint src/lib/agents src/app/api/agents src/app/api/cron/agents src/app/console/agents src/app/agents src/components/agents
```

Expected: PASS

- [ ] **Step 3: Run production build**

Run:

```bash
bun run build
```

Expected: PASS

- [ ] **Step 4: Perform manual verification**

Verify:
- manager can trigger a mock daily report from the Agent detail page
- mock trigger API creates an `event` run
- run history shows the new event run
- chat/manual/cron/mock-event all use the provider layer

- [ ] **Step 5: Commit final fixes**

```bash
git add <touched-files>
git commit -m "fix: finalize agent mock report source"
```
