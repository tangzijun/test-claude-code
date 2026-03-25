# 企业 Agent 平台与日报审核 Agent 首版 Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the first enterprise Agent platform slice so org admins can create a daily-report-review Agent with permissions, configuration, chat entry, execution records, scheduled runs, and DingTalk-triggered processing.

**Architecture:** Introduce a dedicated Agent domain parallel to Skills, with its own persistence, permission checks, run lifecycle, chat surface, and reporting artifacts. Keep the first version template-driven: one `daily_report_review` template, one structured config schema, one execution pipeline, and thin trigger adapters for chat, cron, and DingTalk callbacks.

**Tech Stack:** Next.js App Router, Bun, TypeScript, Drizzle ORM, MySQL, date-fns, Vercel AI SDK, better-auth

---

## File Structure

- Modify: `src/lib/db/schema.ts`
  - Add Agent platform tables and exports.
- Create: `drizzle/migrations/0021_add_agent_platform.sql`
  - Create Agent-related tables.
- Create: `src/lib/agents/types.ts`
  - Shared template/config/result types for the Agent domain.
- Create: `src/lib/agents/service.ts`
  - Core Agent CRUD, config, permission, and visibility logic.
- Create: `src/lib/agents/runs.ts`
  - Run lifecycle creation, status transitions, report persistence, and idempotency helpers.
- Create: `src/lib/agents/templates/daily-report-review.ts`
  - Template executor for daily report review, config update intent parsing, and report generation.
- Create: `src/lib/agents/chat.ts`
  - Distinguish normal query, task execution, and config-change intent.
- Create: `src/lib/agents/dingtalk.ts`
  - DingTalk payload normalization and identity/report-fetch glue.
- Create: `src/lib/agents/__tests__/daily-report-review.test.ts`
  - bun:test coverage for config parsing, permission-sensitive config change, and report grouping.
- Create: `src/app/api/agents/route.ts`
  - List and create Agents.
- Create: `src/app/api/agents/[id]/route.ts`
  - Read and patch Agent metadata/config.
- Create: `src/app/api/agents/[id]/runs/route.ts`
  - List runs and manually create a run.
- Create: `src/app/api/agents/[id]/chat/route.ts`
  - Agent chat entrypoint and command routing.
- Create: `src/app/api/agents/hooks/dingtalk/daily-report/route.ts`
  - DingTalk event trigger endpoint.
- Create: `src/app/api/cron/agents/daily-report/route.ts`
  - Scheduled batch review endpoint.
- Create: `src/app/console/agents/page.tsx`
  - Agent list UI.
- Create: `src/app/console/agents/new/page.tsx`
  - Agent creation page.
- Create: `src/app/console/agents/[id]/page.tsx`
  - Agent detail/config page.
- Create: `src/app/console/agents/[id]/runs/page.tsx`
  - Run history page.
- Create: `src/app/agents/[id]/chat/page.tsx`
  - Agent chat page.
- Create: `src/components/agents/agent-list.tsx`
  - Agent list presentation.
- Create: `src/components/agents/agent-form.tsx`
  - Creation/config form.
- Create: `src/components/agents/agent-runs-table.tsx`
  - Run history table.
- Create: `src/components/agents/agent-chat.tsx`
  - Agent-specific chat surface.
- Modify: `src/components/layout/sidebar.tsx`
  - Add Agent navigation.

### Task 1: Add Agent Platform Persistence

**Files:**
- Modify: `src/lib/db/schema.ts`
- Create: `drizzle/migrations/0021_add_agent_platform.sql`
- Create: `src/lib/agents/types.ts`
- Test: `src/lib/agents/__tests__/daily-report-review.test.ts`

- [ ] **Step 1: Write the failing test for core config typing**

Create a test file that imports the planned Agent config helpers and asserts:
- `daily_report_review` config can be normalized from partial input
- invalid trigger modes are rejected
- report audience config shapes are stable

Example skeleton:

```ts
it("normalizes a daily report review config", () => {
  const config = normalizeDailyReportReviewConfig({
    schedule: { enabled: true, hour: 23, minute: 0 },
  });

  expect(config.schedule.hour).toBe(23);
  expect(config.reports.boss.enabled).toBe(true);
});
```

- [ ] **Step 2: Run the test to verify failure**

Run: `bun test src/lib/agents/__tests__/daily-report-review.test.ts`

Expected: FAIL because the Agent types/helpers do not exist yet.

- [ ] **Step 3: Add schema and migration**

In `src/lib/db/schema.ts`, add tables for:
- `agents`
- `agent_configs`
- `agent_permissions`
- `agent_runs`
- `agent_reports`
- `agent_conversations`
- `agent_messages`

Use focused fields from the spec only. Avoid overbuilding generalized workflow tables.

In `drizzle/migrations/0021_add_agent_platform.sql`, create matching MySQL tables and indexes for:
- org visibility
- agent status
- run lookup by agent and trigger type
- reports by run and type
- conversations/messages by agent and user

- [ ] **Step 4: Add shared Agent type definitions**

Create `src/lib/agents/types.ts` with:
- `AgentTemplateType`
- `AgentStatus`
- `AgentTriggerType`
- `AgentRunStatus`
- `AgentPermission`
- `DailyReportReviewConfig`
- normalized config/result/report types

Keep template typing explicit for `daily_report_review`; do not try to generalize for a marketplace yet.

- [ ] **Step 5: Run the test again**

Run: `bun test src/lib/agents/__tests__/daily-report-review.test.ts`

Expected: FAIL for missing normalization helpers but schema/types compile.

- [ ] **Step 6: Commit**

```bash
git add src/lib/db/schema.ts drizzle/migrations/0021_add_agent_platform.sql src/lib/agents/types.ts src/lib/agents/__tests__/daily-report-review.test.ts
git commit -m "feat: add agent platform persistence schema"
```

### Task 2: Implement Agent Service and Permissions

**Files:**
- Create: `src/lib/agents/service.ts`
- Create: `src/lib/agents/templates/daily-report-review.ts`
- Test: `src/lib/agents/__tests__/daily-report-review.test.ts`

- [ ] **Step 1: Extend the failing tests**

Add tests for:
- only platform admin or org `owner/admin` can create an Agent
- creator plus org `owner/admin` can manage
- org members can use but not manage
- config-change requests from non-managers are rejected

- [ ] **Step 2: Run the tests to verify failure**

Run: `bun test src/lib/agents/__tests__/daily-report-review.test.ts`

Expected: FAIL for missing service and permission helpers.

- [ ] **Step 3: Implement Agent service**

Create `src/lib/agents/service.ts` with focused functions:
- `canCreateAgent(...)`
- `canManageAgent(...)`
- `canUseAgent(...)`
- `listVisibleAgents(...)`
- `createAgent(...)`
- `getAgentDetail(...)`
- `updateAgentConfig(...)`
- `recordAgentConfigChange(...)`

Rules:
- creator automatically gets `manage`
- org `owner/admin` gets `manage`
- org members default to `use`
- config changes must never bypass permission checks

- [ ] **Step 4: Implement daily-report config normalization**

In `src/lib/agents/templates/daily-report-review.ts`, add helpers:
- `normalizeDailyReportReviewConfig`
- `buildConfigChangeFromIntent`
- `validateDailyReportReviewConfigPatch`

Limit mutable fields to the spec:
- schedule enable/time
- report recipients/audiences
- review focus items
- DingTalk trigger on/off

- [ ] **Step 5: Run tests**

Run: `bun test src/lib/agents/__tests__/daily-report-review.test.ts`

Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/lib/agents/service.ts src/lib/agents/templates/daily-report-review.ts src/lib/agents/__tests__/daily-report-review.test.ts
git commit -m "feat: add agent service and permission rules"
```

### Task 3: Add Agent CRUD APIs

**Files:**
- Create: `src/app/api/agents/route.ts`
- Create: `src/app/api/agents/[id]/route.ts`
- Modify: any auth helper imports as needed
- Test: `src/lib/agents/__tests__/daily-report-review.test.ts`

- [ ] **Step 1: Add failing API-shape tests**

Cover:
- list returns visible Agents only
- create rejects unauthorized users
- create only supports `daily_report_review`
- patch rejects non-managers
- patch returns updated config snapshot

- [ ] **Step 2: Run the tests to verify failure**

Run: `bun test src/lib/agents/__tests__/daily-report-review.test.ts`

Expected: FAIL because API adapters do not exist yet.

- [ ] **Step 3: Implement `POST/GET /api/agents`**

Route responsibilities:
- derive current user via `getUser()`
- resolve org membership/admin status
- list visible Agents scoped to the user
- create a new `daily_report_review` Agent with default normalized config

- [ ] **Step 4: Implement `GET/PATCH /api/agents/[id]`**

Route responsibilities:
- return Agent detail + normalized config + permission summary
- patch only through validated config-change service
- reject unsupported template changes

- [ ] **Step 5: Run tests**

Run: `bun test src/lib/agents/__tests__/daily-report-review.test.ts`

Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/app/api/agents/route.ts src/app/api/agents/[id]/route.ts src/lib/agents/__tests__/daily-report-review.test.ts
git commit -m "feat: add agent CRUD APIs"
```

### Task 4: Add Agent Run Lifecycle and Reporting

**Files:**
- Create: `src/lib/agents/runs.ts`
- Modify: `src/lib/agents/templates/daily-report-review.ts`
- Test: `src/lib/agents/__tests__/daily-report-review.test.ts`

- [ ] **Step 1: Add failing tests for run creation and report grouping**

Cover:
- chat/event/schedule all create consistent run records
- failed execution stores `failed` and `errorMessage`
- scheduled batch output generates `hr`, `boss`, and `manager` reports
- duplicate event input can be detected and skipped or marked idempotent

- [ ] **Step 2: Run the tests to verify failure**

Run: `bun test src/lib/agents/__tests__/daily-report-review.test.ts`

Expected: FAIL because run lifecycle helpers are missing.

- [ ] **Step 3: Implement run service**

Create `src/lib/agents/runs.ts` with:
- `createAgentRun(...)`
- `startAgentRun(...)`
- `completeAgentRun(...)`
- `failAgentRun(...)`
- `saveAgentReports(...)`
- idempotency helper for DingTalk event payloads

Store only essential run input/output summaries in the first version.

- [ ] **Step 4: Implement daily-report execution stub**

In `src/lib/agents/templates/daily-report-review.ts`, add the first executable template pipeline:
- normalize incoming daily report payloads
- run a deterministic review stub or model-ready input builder
- group batch results into three report shapes

The goal here is not full AI quality yet; it is platform execution plumbing plus stable outputs.

- [ ] **Step 5: Run tests**

Run: `bun test src/lib/agents/__tests__/daily-report-review.test.ts`

Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/lib/agents/runs.ts src/lib/agents/templates/daily-report-review.ts src/lib/agents/__tests__/daily-report-review.test.ts
git commit -m "feat: add agent run lifecycle and reports"
```

### Task 5: Add Agent Chat Interpreter and Chat API

**Files:**
- Create: `src/lib/agents/chat.ts`
- Create: `src/app/api/agents/[id]/chat/route.ts`
- Create: `src/app/agents/[id]/chat/page.tsx`
- Create: `src/components/agents/agent-chat.tsx`
- Test: `src/lib/agents/__tests__/daily-report-review.test.ts`

- [ ] **Step 1: Add failing tests for chat intent routing**

Cover:
- plain query becomes a task run
- config-change intent from manager becomes a validated config patch
- config-change intent from non-manager is rejected
- chat response includes whether config changed or task executed

- [ ] **Step 2: Run the tests to verify failure**

Run: `bun test src/lib/agents/__tests__/daily-report-review.test.ts`

Expected: FAIL because chat interpreter does not exist yet.

- [ ] **Step 3: Implement chat interpreter**

Create `src/lib/agents/chat.ts` with helpers:
- `classifyAgentChatIntent(...)`
- `handleAgentChatMessage(...)`

Keep classification rule-based first where possible:
- obvious config phrases (改为/改成/调整/关闭/开启)
- otherwise default to query/task execution

Only managers can route into config mutation flow.

- [ ] **Step 4: Implement chat API and page**

API route:
- verify user can use the Agent
- call chat interpreter
- create runs for task execution requests

UI page:
- minimal Agent-specific chat shell
- message list + input
- show system feedback for config changes

- [ ] **Step 5: Run tests**

Run: `bun test src/lib/agents/__tests__/daily-report-review.test.ts`

Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/lib/agents/chat.ts src/app/api/agents/[id]/chat/route.ts src/app/agents/[id]/chat/page.tsx src/components/agents/agent-chat.tsx src/lib/agents/__tests__/daily-report-review.test.ts
git commit -m "feat: add enterprise agent chat flow"
```

### Task 6: Add Agent Console UI

**Files:**
- Create: `src/app/console/agents/page.tsx`
- Create: `src/app/console/agents/new/page.tsx`
- Create: `src/app/console/agents/[id]/page.tsx`
- Create: `src/app/console/agents/[id]/runs/page.tsx`
- Create: `src/components/agents/agent-list.tsx`
- Create: `src/components/agents/agent-form.tsx`
- Create: `src/components/agents/agent-runs-table.tsx`
- Modify: `src/components/layout/sidebar.tsx`

- [ ] **Step 1: Create a manual UI verification checklist**

Cover:
- agent list visible in console navigation
- authorized user can create a `daily_report_review` Agent
- detail page shows config summary
- non-manager sees read-only config state
- runs page shows empty and populated states
- agent chat page link is discoverable

- [ ] **Step 2: Implement list/new/detail/runs pages**

Use existing console patterns:
- server-side auth guards
- minimal reusable components
- one template option for creation
- read-only vs editable config panels based on permission summary

- [ ] **Step 3: Add sidebar entry**

Add a dedicated `企业Agent` or `Agents` console navigation item with the same org-manager visibility logic used for org account features.

- [ ] **Step 4: Manually verify the UI**

Run: `bun dev`

Verify:
- `/console/agents`
- `/console/agents/new`
- `/console/agents/[id]`
- `/console/agents/[id]/runs`
- `/agents/[id]/chat`

- [ ] **Step 5: Run lint**

Run: `bun run lint`

Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/app/console/agents src/components/agents src/components/layout/sidebar.tsx src/app/agents/[id]/chat/page.tsx
git commit -m "feat: add enterprise agent console pages"
```

### Task 7: Add Scheduled and DingTalk Trigger Adapters

**Files:**
- Create: `src/lib/agents/dingtalk.ts`
- Create: `src/app/api/agents/hooks/dingtalk/daily-report/route.ts`
- Create: `src/app/api/cron/agents/daily-report/route.ts`
- Modify: `src/lib/agents/runs.ts`
- Test: `src/lib/agents/__tests__/daily-report-review.test.ts`

- [ ] **Step 1: Add failing tests for trigger adapters**

Cover:
- DingTalk payload normalization
- repeated callback payload dedupe/idempotency
- scheduled trigger picks active Agents with schedule enabled
- scheduled run generates three report types

- [ ] **Step 2: Run the tests to verify failure**

Run: `bun test src/lib/agents/__tests__/daily-report-review.test.ts`

Expected: FAIL because trigger adapters do not exist yet.

- [ ] **Step 3: Implement DingTalk adapter**

Create `src/lib/agents/dingtalk.ts` to:
- validate payload shape
- normalize employee/report identifiers
- expose a stable internal event format

Do not hardcode business logic into the route.

- [ ] **Step 4: Implement DingTalk hook and cron routes**

Hook route:
- authenticate request as required by DingTalk integration
- normalize payload
- resolve matching active Agents
- create event-triggered runs

Cron route:
- find active Agents with schedule enabled
- create batch runs at the configured time window
- persist reports

- [ ] **Step 5: Run tests**

Run: `bun test src/lib/agents/__tests__/daily-report-review.test.ts`

Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/lib/agents/dingtalk.ts src/app/api/agents/hooks/dingtalk/daily-report/route.ts src/app/api/cron/agents/daily-report/route.ts src/lib/agents/runs.ts src/lib/agents/__tests__/daily-report-review.test.ts
git commit -m "feat: add agent schedule and dingtalk triggers"
```

### Task 8: Final Verification

**Files:**
- Modify: any touched files needed to resolve verification issues

- [ ] **Step 1: Run targeted tests**

Run:

```bash
bun test src/lib/agents/__tests__/daily-report-review.test.ts
```

Expected: PASS

- [ ] **Step 2: Run lint**

Run:

```bash
bun run lint
```

Expected: PASS

- [ ] **Step 3: Run production build**

Run:

```bash
bun run build
```

Expected: PASS

- [ ] **Step 4: Perform manual end-to-end verification**

Verify:
- authorized user creates a daily report review Agent
- non-manager cannot edit config through page or chat
- manager can change schedule via chat command
- chat query creates an Agent run and returns result
- scheduled run creates reports for `hr`, `boss`, and `manager`
- DingTalk callback creates one run per new daily report event
- run history and reports are visible from the console

- [ ] **Step 5: Commit final fixes**

```bash
git add <touched-files>
git commit -m "fix: finalize enterprise agent platform v1"
```
