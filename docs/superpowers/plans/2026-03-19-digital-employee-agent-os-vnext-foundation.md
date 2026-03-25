# 企业数字员工 Agent OS vNext Foundation Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the first clean-slate Digital Employee foundation so the product can create multiple digital employees, route chat through a new OS kernel and runtime, manage long-running tasks, and record production-grade runs without depending on the legacy daily-report Agent design.

**Architecture:** Introduce a new `digital-employees` domain parallel to the existing `agents` domain rather than extending it. The first slice should add new persistence objects (`DigitalEmployee`, `Persona`, `Task`, `Run`), a hybrid OS kernel (prompt + protocols + policy), a lightweight runtime engine with clear module boundaries, and minimal product surfaces (directory, detail, chat, task list, run list) that exercise the new architecture end to end.

**Tech Stack:** Next.js App Router, Bun, TypeScript, bun:test, Zod, Drizzle ORM, MySQL, better-auth, Vercel AI SDK

---

## Execution Summary

This vNext foundation slice should stay focused on five deliverables:

1. A new `digital-employees` persistence model independent from the legacy `agents` tables.
2. A hybrid `Agent OS Kernel` with shared prompt assets, protocol schemas, policy helpers, and staged decision interfaces.
3. A lightweight `Digital Employee Runtime` with clear boundaries: intake, context loading, OS decision, policy guard, draft building, execution, truth rendering, and run recording.
4. Minimal APIs and product surfaces centered on digital employees: directory, detail, chat, tasks, and runs.
5. Production-grade truth and audit behavior for all action-like flows, even when the initial executor remains intentionally small.

Anything beyond these five points belongs in the next slice.

## Scope Boundaries

- Do not reuse the existing `src/lib/agents/*` domain as the architectural center.
- Do not migrate or delete the current `agents` implementation in this slice.
- Do not implement advanced memory retrieval, retry engines, or generic workflow DSLs yet.
- Do not implement business-specific templates such as “日报审核” as first-class architecture anchors.
- Do not overbuild tool execution; the first slice may stub or narrow the executor, but the runtime interfaces must be production-oriented.

## File Structure

- Modify: `src/lib/db/schema.ts`
  - Add the new `digital_employees` domain tables while leaving legacy `agents` tables intact.
- Create: `drizzle/migrations/0025_add_digital_employee_vnext.sql`
  - Create new persistence tables for digital employees, personas, admins, tasks, runs, memories, and audit logs.
- Create: `src/lib/digital-employees/types.ts`
  - Shared domain types for `DigitalEmployee`, `Persona`, `Task`, `Run`, truth states, and status enums.
- Create: `src/lib/digital-employees/os-types.ts`
  - Prompt-builder and kernel IO types.
- Create: `src/lib/digital-employees/os-protocols.ts`
  - Zod schemas for `IntentDecision`, `IdentityUpdateDraft`, `TaskDelegationDraft`, `ToolActionDraft`, and truth/memory recommendations.
- Create: `src/lib/digital-employees/os-prompts/core.md`
  - Shared kernel prompt rules.
- Create: `src/lib/digital-employees/os-prompts/build-system-prompt.ts`
  - Prompt builder for kernel calls.
- Create: `src/lib/digital-employees/kernel/index.ts`
  - Public decision interface for staged kernel calls.
- Create: `src/lib/digital-employees/kernel/intent-decision.ts`
  - Phase 1 kernel decision entrypoint.
- Create: `src/lib/digital-employees/kernel/action-draft.ts`
  - Phase 2 draft generation entrypoint.
- Create: `src/lib/digital-employees/kernel/post-action.ts`
  - Phase 3 truth/memory recommendation entrypoint.
- Create: `src/lib/digital-employees/runtime/input-router.ts`
  - Normalize chat, cron, webhook, and manual trigger requests.
- Create: `src/lib/digital-employees/runtime/context-loader.ts`
  - Load persona, permissions, tools, tasks, and related memory summaries.
- Create: `src/lib/digital-employees/runtime/policy-guard.ts`
  - Hard authorization and policy checks.
- Create: `src/lib/digital-employees/runtime/draft-builder.ts`
  - Convert kernel outputs into executable runtime draft objects.
- Create: `src/lib/digital-employees/runtime/executor.ts`
  - Apply persona updates, create tasks, invoke tools, and update run state.
- Create: `src/lib/digital-employees/runtime/truth-renderer.ts`
  - Map run state and execution result into user-visible truth labels.
- Create: `src/lib/digital-employees/runtime/run-recorder.ts`
  - Persist runs, state transitions, and audit events.
- Create: `src/lib/digital-employees/service.ts`
  - CRUD and list/query helpers for digital employees, personas, tasks, runs, and admin membership.
- Create: `src/lib/digital-employees/kernel.test.ts`
  - bun:test coverage for protocol parsing, prompt building, and staged kernel decisions.
- Create: `src/lib/digital-employees/runtime.test.ts`
  - bun:test coverage for runtime routing, policy checks, truth rendering, and run/task state transitions.
- Create: `src/app/api/digital-employees/route.ts`
  - List/create digital employees.
- Create: `src/app/api/digital-employees/[id]/route.ts`
  - Fetch/update digital employee detail and persona.
- Create: `src/app/api/digital-employees/[id]/chat/route.ts`
  - Chat entrypoint using the new runtime.
- Create: `src/app/api/digital-employees/[id]/tasks/route.ts`
  - List/create/pause/resume tasks.
- Create: `src/app/api/digital-employees/[id]/runs/route.ts`
  - List runs and manual triggers.
- Create: `src/app/console/digital-employees/page.tsx`
  - Digital employee directory page.
- Create: `src/app/console/digital-employees/new/page.tsx`
  - Creation page.
- Create: `src/app/console/digital-employees/[id]/page.tsx`
  - Detail and persona overview page.
- Create: `src/app/console/digital-employees/[id]/tasks/page.tsx`
  - Task list and governance view.
- Create: `src/app/console/digital-employees/[id]/runs/page.tsx`
  - Run history page.
- Create: `src/app/digital-employees/[id]/chat/page.tsx`
  - Primary user-facing chat page.
- Create: `src/components/digital-employees/digital-employee-form.tsx`
  - Creation and edit UI.
- Create: `src/components/digital-employees/digital-employee-list.tsx`
  - Directory view.
- Create: `src/components/digital-employees/digital-employee-chat.tsx`
  - Chat view with truth-state rendering.
- Create: `src/components/digital-employees/digital-employee-task-list.tsx`
  - Task governance view.
- Create: `src/components/digital-employees/digital-employee-run-list.tsx`
  - Run/audit view.
- Modify: `src/components/layout/sidebar.tsx`
  - Add a top-level digital employee entry.

### Task 1: Create the New Domain Persistence Layer

**Files:**
- Modify: `src/lib/db/schema.ts`
- Create: `drizzle/migrations/0025_add_digital_employee_vnext.sql`
- Create: `src/lib/digital-employees/types.ts`
- Test: `src/lib/digital-employees/runtime.test.ts`

- [ ] **Step 1: Write the failing domain tests**

Add tests asserting:
- `DigitalEmployeeStatus`, `TaskStatus`, `RunStatus`, and `TruthState` enums exist and match the vNext spec.
- a `Task` can exist without any runs yet.
- a `Run` can exist without a `taskId`.

Example skeleton:

```ts
import { expect, it } from "bun:test";
import { RUN_STATUSES, TASK_STATUSES, TRUTH_STATES } from "@/lib/digital-employees/types";

it("allows standalone conversation runs without a task", () => {
  expect(RUN_STATUSES).toContain("received");
  expect(TASK_STATUSES).toContain("draft");
  expect(TRUTH_STATES).toContain("已生成草稿");
});
```

- [ ] **Step 2: Run the test to verify failure**

Run: `bun test src/lib/digital-employees/runtime.test.ts`

Expected: FAIL because the new domain types do not exist yet.

- [ ] **Step 3: Add new persistence tables**

In `src/lib/db/schema.ts` and `drizzle/migrations/0025_add_digital_employee_vnext.sql`, add focused new tables for:
- `digital_employees`
- `digital_employee_personas`
- `digital_employee_admins`
- `digital_employee_tasks`
- `digital_employee_runs`
- `digital_employee_memories`
- `digital_employee_audit_logs`

Keep them scoped to the vNext foundation slice. Do not model retries, workflow graphs, or multi-tenant tool registries yet.

- [ ] **Step 4: Add shared vNext domain types**

In `src/lib/digital-employees/types.ts`, define:
- `DigitalEmployeeStatus`
- `TaskStatus`
- `RunStatus`
- `TruthState`
- `DigitalEmployee`
- `Persona`
- `Task`
- `Run`
- minimal helper constants for tests and runtime code

- [ ] **Step 5: Run the tests again**

Run: `bun test src/lib/digital-employees/runtime.test.ts`

Expected: PASS for type-level/runtime-enum coverage.

- [ ] **Step 6: Commit**

```bash
git add src/lib/db/schema.ts drizzle/migrations/0025_add_digital_employee_vnext.sql src/lib/digital-employees/types.ts src/lib/digital-employees/runtime.test.ts
git commit -m "feat: add digital employee vnext persistence"
```

### Task 2: Build the Hybrid Kernel Foundation

**Files:**
- Create: `src/lib/digital-employees/os-types.ts`
- Create: `src/lib/digital-employees/os-protocols.ts`
- Create: `src/lib/digital-employees/os-prompts/core.md`
- Create: `src/lib/digital-employees/os-prompts/build-system-prompt.ts`
- Create: `src/lib/digital-employees/kernel/index.ts`
- Create: `src/lib/digital-employees/kernel/intent-decision.ts`
- Create: `src/lib/digital-employees/kernel/action-draft.ts`
- Create: `src/lib/digital-employees/kernel/post-action.ts`
- Test: `src/lib/digital-employees/kernel.test.ts`

- [ ] **Step 1: Write the failing kernel tests**

Cover:
- prompt builder injects persona, user, tools, memory, and context in the expected order.
- `IntentDecision` parses one of the allowed top-level intents.
- `IdentityUpdateDraft` and `TaskDelegationDraft` parse valid draft outputs.
- `KernelDecisionEnvelope` can be assembled in two-stage mode.

- [ ] **Step 2: Run the tests to verify failure**

Run: `bun test src/lib/digital-employees/kernel.test.ts`

Expected: FAIL because the kernel files do not exist yet.

- [ ] **Step 3: Add kernel types and protocols**

In `src/lib/digital-employees/os-types.ts` and `src/lib/digital-employees/os-protocols.ts`, add:
- prompt builder IO types
- `IntentDecision`
- `IdentityUpdateDraft`
- `TaskDelegationDraft`
- `ToolActionDraft`
- `TruthStateRecommendation`
- `MemoryWriteRecommendation`
- `KernelDecisionEnvelope`

- [ ] **Step 4: Add the shared OS prompt and builder**

Write `src/lib/digital-employees/os-prompts/core.md` with the shared OS rules only.

Implement `src/lib/digital-employees/os-prompts/build-system-prompt.ts` so it composes:
1. core prompt
2. persona
3. user
4. tool capability descriptions
5. memory summaries
6. current context

- [ ] **Step 5: Add staged kernel interfaces**

Implement:
- `intent-decision.ts`
- `action-draft.ts`
- `post-action.ts`
- `index.ts`

The first slice can use deterministic adapters or narrow model-backed calls, but the interface must reflect staged kernel decisions rather than a single all-in-one response.

- [ ] **Step 6: Run the tests**

Run: `bun test src/lib/digital-employees/kernel.test.ts`

Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add src/lib/digital-employees/os-types.ts src/lib/digital-employees/os-protocols.ts src/lib/digital-employees/os-prompts/core.md src/lib/digital-employees/os-prompts/build-system-prompt.ts src/lib/digital-employees/kernel src/lib/digital-employees/kernel.test.ts
git commit -m "feat: add digital employee hybrid kernel"
```

### Task 3: Build the Lightweight Runtime Engine

**Files:**
- Create: `src/lib/digital-employees/runtime/input-router.ts`
- Create: `src/lib/digital-employees/runtime/context-loader.ts`
- Create: `src/lib/digital-employees/runtime/policy-guard.ts`
- Create: `src/lib/digital-employees/runtime/draft-builder.ts`
- Create: `src/lib/digital-employees/runtime/executor.ts`
- Create: `src/lib/digital-employees/runtime/truth-renderer.ts`
- Create: `src/lib/digital-employees/runtime/run-recorder.ts`
- Modify: `src/lib/digital-employees/runtime.test.ts`

- [ ] **Step 1: Add failing runtime tests**

Cover:
- input routing distinguishes `conversation_run`, `task_run`, and `event_run`.
- policy guard blocks non-admin identity updates.
- truth renderer maps `draft_ready` to `已生成草稿`.
- run recorder preserves valid state transitions.

Example skeleton:

```ts
import { routeRuntimeInput } from "@/lib/digital-employees/runtime/input-router";
import { renderTruthState } from "@/lib/digital-employees/runtime/truth-renderer";

it("maps draft-ready runs to 已生成草稿", () => {
  expect(renderTruthState({ runStatus: "draft_ready", executed: false })).toBe("已生成草稿");
});
```

- [ ] **Step 2: Run tests to verify failure**

Run: `bun test src/lib/digital-employees/runtime.test.ts`

Expected: FAIL because the runtime modules do not exist yet.

- [ ] **Step 3: Implement input, context, and policy modules**

Add:
- `input-router.ts`
- `context-loader.ts`
- `policy-guard.ts`

The policy layer must hard-stop unauthorized admin actions; do not push that decision into prompt logic.

- [ ] **Step 4: Implement draft, execution, truth, and run recording**

Add:
- `draft-builder.ts`
- `executor.ts`
- `truth-renderer.ts`
- `run-recorder.ts`

For this slice, executor can stay narrow:
- apply persona updates
- create/update tasks
- create run records
- stub non-critical external tool calls with explicit “not implemented yet” results if necessary

- [ ] **Step 5: Run tests**

Run: `bun test src/lib/digital-employees/runtime.test.ts`

Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/lib/digital-employees/runtime src/lib/digital-employees/runtime.test.ts
git commit -m "feat: add digital employee runtime foundation"
```

### Task 4: Add Services and APIs for Digital Employees, Tasks, and Runs

**Files:**
- Create: `src/lib/digital-employees/service.ts`
- Create: `src/app/api/digital-employees/route.ts`
- Create: `src/app/api/digital-employees/[id]/route.ts`
- Create: `src/app/api/digital-employees/[id]/chat/route.ts`
- Create: `src/app/api/digital-employees/[id]/tasks/route.ts`
- Create: `src/app/api/digital-employees/[id]/runs/route.ts`
- Modify: `src/lib/digital-employees/runtime.test.ts`

- [ ] **Step 1: Add failing service/API tests**

Cover:
- org admin can create a digital employee.
- non-admin can use but cannot mutate persona.
- task creation returns a task in `draft` or `active` based on completeness.
- chat requests create a run and return a truth-state-aware response.

- [ ] **Step 2: Run tests to verify failure**

Run: `bun test src/lib/digital-employees/runtime.test.ts src/lib/digital-employees/kernel.test.ts`

Expected: FAIL because the service and routes do not exist yet.

- [ ] **Step 3: Implement the service layer**

In `src/lib/digital-employees/service.ts`, add focused helpers for:
- list/create/get digital employees
- read/update personas
- list/create/update tasks
- list runs
- resolve admin vs member permissions

Keep all behavior scoped to the new vNext domain.

- [ ] **Step 4: Implement the API routes**

Add the new `/api/digital-employees/*` routes and ensure:
- chat goes through the new runtime
- task creation respects the task lifecycle model
- run listing returns task-linked and standalone runs
- response objects expose truth state and minimal audit metadata

- [ ] **Step 5: Run tests**

Run: `bun test src/lib/digital-employees/runtime.test.ts src/lib/digital-employees/kernel.test.ts`

Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/lib/digital-employees/service.ts src/app/api/digital-employees
git commit -m "feat: add digital employee vnext APIs"
```

### Task 5: Add the Minimal Product Surfaces

**Files:**
- Create: `src/app/console/digital-employees/page.tsx`
- Create: `src/app/console/digital-employees/new/page.tsx`
- Create: `src/app/console/digital-employees/[id]/page.tsx`
- Create: `src/app/console/digital-employees/[id]/tasks/page.tsx`
- Create: `src/app/console/digital-employees/[id]/runs/page.tsx`
- Create: `src/app/digital-employees/[id]/chat/page.tsx`
- Create: `src/components/digital-employees/digital-employee-form.tsx`
- Create: `src/components/digital-employees/digital-employee-list.tsx`
- Create: `src/components/digital-employees/digital-employee-chat.tsx`
- Create: `src/components/digital-employees/digital-employee-task-list.tsx`
- Create: `src/components/digital-employees/digital-employee-run-list.tsx`
- Modify: `src/components/layout/sidebar.tsx`
- Test: `e2e/digital-employees.spec.ts`

- [ ] **Step 1: Add the failing E2E**

Create `e2e/digital-employees.spec.ts` covering the clean-slate vNext flow:
- open digital employee directory
- create a digital employee
- open chat as admin
- send an identity-update or task-delegation message
- confirm the response shows a truth state such as `已生成草稿` or `已创建`
- open tasks or runs page and verify the created object appears

- [ ] **Step 2: Run the E2E to verify failure**

Run:

```bash
TEST_AUTH_CONFIGURED=true \
PLAYWRIGHT_STORAGE_STATE=playwright/.auth/user.json \
bunx playwright test e2e/digital-employees.spec.ts
```

Expected: FAIL because the new pages and routes do not exist yet.

- [ ] **Step 3: Implement the minimal UI**

Build:
- directory
- creation
- detail/persona summary
- chat
- task list
- run list

The UI should make it obvious that the product center is “数字员工”, not “功能模板”.

- [ ] **Step 4: Run full verification**

Run:

```bash
bun test src/lib/digital-employees/kernel.test.ts src/lib/digital-employees/runtime.test.ts
bun run lint src/lib/digital-employees src/app/api/digital-employees src/app/console/digital-employees src/app/digital-employees src/components/digital-employees e2e/digital-employees.spec.ts
bun run build
TEST_AUTH_CONFIGURED=true \
PLAYWRIGHT_STORAGE_STATE=playwright/.auth/user.json \
bunx playwright test e2e/digital-employees.spec.ts
```

Expected:
- bun tests PASS
- lint PASS
- build PASS
- Playwright PASS

- [ ] **Step 5: Commit**

```bash
git add src/app/console/digital-employees src/app/digital-employees src/components/digital-employees src/components/layout/sidebar.tsx e2e/digital-employees.spec.ts
git commit -m "feat: add digital employee vnext product surfaces"
```

### Task 6: Document the vNext Slice Boundary

**Files:**
- Modify: `docs/superpowers/specs/2026-03-19-digital-employee-agent-os-vnext-design.md`
- Modify: `docs/superpowers/plans/2026-03-19-digital-employee-agent-os-vnext-foundation.md`

- [ ] **Step 1: Add a “Deferred to next slice” note to the spec**

Document that these remain out of scope for the foundation slice:
- advanced memory retrieval and conflict resolution
- retry/recovery engine
- generic workflow DSL
- cross-digital-employee coordination
- external delivery channel production hardening

- [ ] **Step 2: Update this plan with execution notes only if needed**

Do not widen scope; just record learnings that affect implementation order.

- [ ] **Step 3: Final diff review**

Run: `git diff --stat`

Expected: only vNext digital-employee files and the related docs are present.

- [ ] **Step 4: Commit**

```bash
git add docs/superpowers/specs/2026-03-19-digital-employee-agent-os-vnext-design.md docs/superpowers/plans/2026-03-19-digital-employee-agent-os-vnext-foundation.md
git commit -m "docs: record digital employee vnext slice boundary"
```

## Verification Checklist

- [ ] `bun test src/lib/digital-employees/kernel.test.ts src/lib/digital-employees/runtime.test.ts`
- [ ] `bun run lint src/lib/digital-employees src/app/api/digital-employees src/app/console/digital-employees src/app/digital-employees src/components/digital-employees e2e/digital-employees.spec.ts`
- [ ] `bun run build`
- [ ] `TEST_AUTH_CONFIGURED=true PLAYWRIGHT_STORAGE_STATE=playwright/.auth/user.json bunx playwright test e2e/digital-employees.spec.ts`

## Notes for the Implementer

- Treat the current `agents` domain as legacy/parallel during this slice. Do not couple new vNext decisions to the old runtime.
- Keep `Digital Employee` as the product center in every UI and API naming choice.
- Keep `Runtime Engine` as the technical center in every service/runtime boundary.
- Use staged kernel decisions; do not collapse intent, draft, truth, and memory recommendations into one opaque call.
- Prefer narrow, explicit modules over a single oversized runtime service.
