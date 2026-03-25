# 数字员工 Agent OS 基础设施 Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the first Digital Employee Agent OS foundation so every agent chat request can run through a shared core prompt, structured intent classification, and admin-safe draft protocols for identity updates and long-running task delegation.

**Architecture:** Keep the current daily-report-review agent working, but insert a reusable OS layer in front of it. The first slice should add a shared prompt kernel, a prompt builder, typed schemas for intent and draft actions, and a chat routing layer that classifies requests before deciding whether to answer, ask a clarification, update agent settings, create a task draft, or fall through to the existing daily report execution path.

**Tech Stack:** Next.js App Router, Bun, TypeScript, bun:test, Zod, Drizzle ORM, Vercel AI SDK

---

## Execution Summary

This first slice should stay ruthlessly focused on five deliverables:

1. A shared `Agent OS` prompt builder that always composes the same core rules with persona, user role, tools, memory summary, and current context.
2. Structured schemas for `IntentClassification`, `IdentityUpdateDraft`, and `TaskDelegationDraft`.
3. A unified chat OS routing layer that decides whether to answer, ask one clarification, emit a draft, or fall through to the current daily-report execution path.
4. A truth-expression layer so action-like replies can distinguish `已理解`, `已生成草稿`, `已创建`, `已执行`, and `未完成`.
5. Minimal tool and memory injection, with query tools treated as low-risk context enhancers and action tools treated as draft-first system actions.

Anything beyond these five points belongs in the next slice.

## File Structure

- Create: `src/lib/agents/os-prompts/core.md`
  - Shared Digital Employee OS prompt rules used by all agents.
- Create: `src/lib/agents/os-prompts/build-agent-system-prompt.ts`
  - Prompt composer that merges the shared OS prompt with persona, user, tools, memory, and current context.
- Create: `src/lib/agents/os-types.ts`
  - Typed prompt-builder input/output contracts.
- Create: `src/lib/agents/os-protocols.ts`
  - Zod schemas and exported types for intent classification, identity update drafts, and task delegation drafts.
- Create: `src/lib/agents/os.test.ts`
  - Focused bun:test coverage for prompt composition and protocol parsing helpers.
- Modify: `src/lib/agents/chat.ts`
  - Replace narrow config-change detection with an OS routing layer that emits structured decisions.
- Modify: `src/lib/agents/service.ts`
  - Add helpers to surface agent persona/admin context needed by the prompt builder and structured actions.
- Modify: `src/lib/agents/types.ts`
  - Add minimal shared types needed to bridge old daily-report config with new OS-layer concepts.
- Modify: `src/app/api/agents/[id]/chat/route.ts`
  - Keep request/response shape stable while routing through the new OS layer.
- Modify: `src/lib/agents/daily-report-review.test.ts`
  - Preserve current daily report behavior and add regression coverage for the OS integration path where needed.

## Delivery Rules

- Do not redesign the UI in this phase.
- Do not replace the current daily report execution pipeline.
- Do not introduce real memory persistence or real task persistence yet; drafts are enough for this slice.
- Do not let the model directly mutate config or create tasks; the OS layer should emit drafts and system code should decide how to apply them.
- Preserve the existing chat response shape so the current chat UI and E2E tests keep working.

### Task 1: Add OS Types and Protocol Schemas

**Files:**
- Create: `src/lib/agents/os-types.ts`
- Create: `src/lib/agents/os-protocols.ts`
- Create: `src/lib/agents/os.test.ts`

- [ ] **Step 1: Write the failing protocol tests**

Add tests that assert:
- `IntentClassificationSchema` accepts the six agreed intent types.
- `IdentityUpdateDraftSchema` parses admin-setting updates.
- `TaskDelegationDraftSchema` marks incomplete tasks with `readyToExecute = false`.

Example skeleton:

```ts
import { expect, it } from "bun:test";
import {
  IntentClassificationSchema,
  TaskDelegationDraftSchema,
} from "@/lib/agents/os-protocols";

it("parses a task delegation draft", () => {
  const draft = TaskDelegationDraftSchema.parse({
    taskType: "scheduled_insight_report",
    goal: "Send a nightly insight report",
    schedule: "0 0 * * *",
    targetAudience: ["老板"],
    deliveryChannel: "email",
    contentScope: ["全员"],
    toolRequirements: ["email"],
    missingFields: [],
    readyToExecute: true,
  });

  expect(draft.deliveryChannel).toBe("email");
});
```

- [ ] **Step 2: Run the test to verify failure**

Run: `bun test src/lib/agents/os.test.ts`

Expected: FAIL because the OS types and schemas do not exist yet.

- [ ] **Step 3: Add OS builder types**

In `src/lib/agents/os-types.ts`, define:
- `AgentPersonaContext`
- `AgentUserContext`
- `AgentMemoryContext`
- `AgentToolContext`
- `AgentPromptBuildInput`
- `BuiltAgentPrompt`

Keep them narrowly scoped to the spec fields already agreed.

- [ ] **Step 4: Add OS protocol schemas**

In `src/lib/agents/os-protocols.ts`, add Zod schemas and exported inferred types for:
- `IntentClassificationSchema`
- `IdentityUpdateDraftSchema`
- `TaskDelegationDraftSchema`

Use enum/string-literal fields exactly matching the spec:
- `conversation`
- `analysis`
- `identity_update`
- `task_create_or_update`
- `immediate_action`
- `tool_request`

- [ ] **Step 5: Run the test again**

Run: `bun test src/lib/agents/os.test.ts`

Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/lib/agents/os-types.ts src/lib/agents/os-protocols.ts src/lib/agents/os.test.ts
git commit -m "feat: add digital employee os protocols"
```

### Task 2: Add the Shared OS Prompt and Prompt Builder

**Files:**
- Create: `src/lib/agents/os-prompts/core.md`
- Create: `src/lib/agents/os-prompts/build-agent-system-prompt.ts`
- Modify: `src/lib/agents/os.test.ts`

- [ ] **Step 1: Extend tests for prompt composition**

Add tests that assert:
- the built prompt includes the shared OS principles.
- persona fields appear in the final prompt.
- user role, tools, and memory summaries are appended in the expected order.

Example skeleton:

```ts
import { buildAgentSystemPrompt } from "@/lib/agents/os-prompts/build-agent-system-prompt";

it("builds a system prompt with persona and user context", () => {
  const prompt = buildAgentSystemPrompt({
    persona: {
      name: "小智",
      identity: "销售管理助理",
      role: "数字员工",
      responsibilities: ["观察团队执行质量"],
      personality: ["主动", "可靠"],
      adminRules: ["仅管理员可修改设定"],
    },
    user: {
      userId: "u_1",
      relationshipToAgent: "admin",
      permissions: ["manage"],
    },
    memory: { summaries: ["销售团队最近两周风险较多"] },
    tools: { availableTools: ["email", "daily_reports"] },
    context: { conversationSummary: "管理员正在分配夜间洞察任务" },
  });

  expect(prompt.systemPrompt).toContain("积极推进，但绝不越权");
  expect(prompt.systemPrompt).toContain("销售管理助理");
  expect(prompt.systemPrompt).toContain("email");
});
```

- [ ] **Step 2: Run the test to verify failure**

Run: `bun test src/lib/agents/os.test.ts`

Expected: FAIL because the prompt builder and `core.md` do not exist yet.

- [ ] **Step 3: Write `core.md`**

Add the shared OS prompt with these fixed sections:
- Role
- Core Principles
- Message Handling
- Intent Categories
- Clarification Rules
- Memory Rules
- Tool Rules
- Output Rules

Keep the file generic; do not include any specific agent persona or user details.

- [ ] **Step 4: Implement `buildAgentSystemPrompt(...)`**

In `src/lib/agents/os-prompts/build-agent-system-prompt.ts`:
- read `core.md`
- inject persona, user, tools, memory, and context blocks
- return `{ systemPrompt }`

Keep assembly order exactly:
1. `core.md`
2. persona
3. user
4. tools
5. memory
6. context

- [ ] **Step 5: Run tests**

Run: `bun test src/lib/agents/os.test.ts`

Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/lib/agents/os-prompts/core.md src/lib/agents/os-prompts/build-agent-system-prompt.ts src/lib/agents/os.test.ts
git commit -m "feat: add digital employee os prompt builder"
```

### Task 3: Add an OS Routing Layer to Agent Chat

**Files:**
- Modify: `src/lib/agents/chat.ts`
- Modify: `src/lib/agents/service.ts`
- Modify: `src/lib/agents/os.test.ts`
- Modify: `src/lib/agents/daily-report-review.test.ts`

- [ ] **Step 1: Add failing routing tests**

Add tests that assert:
- admin messages that change identity route to `identity_update`.
- non-admin identity updates are rejected before mutation.
- clear long-running commands route to `task_create_or_update`.
- normal member questions still route to the existing task-analysis flow.

Example skeleton:

```ts
it("classifies admin identity update requests", async () => {
  const result = await routeAgentChatMessage({
    message: "你现在的身份改成销售管理助理",
    canManage: true,
  });

  expect(result.intent.intentType).toBe("identity_update");
});
```

- [ ] **Step 2: Run tests to verify failure**

Run: `bun test src/lib/agents/os.test.ts src/lib/agents/daily-report-review.test.ts`

Expected: FAIL because the OS routing helpers do not exist yet.

- [ ] **Step 3: Add persona/context helpers in service**

In `src/lib/agents/service.ts`, add a focused helper that returns the prompt-building context for one agent:
- name
- template type
- current config summary
- user permission summary
- minimal admin rules string list

Do not overbuild memory/tool lookup yet; stub with narrow summaries if needed.

- [ ] **Step 4: Replace narrow intent detection with OS routing**

In `src/lib/agents/chat.ts`:
- keep the current public `handleAgentChatMessage(...)` entrypoint.
- add a routing helper that:
  - builds the system prompt context
  - classifies the message into one of the six intent types
  - returns one of:
    - admin-forbidden result
    - identity-update draft result
    - task-delegation draft result
    - fallthrough to current daily report execution

For this phase, classification can be deterministic/rule-backed if needed, but the code shape must align with the new OS protocols and prompt-builder contracts.

- [ ] **Step 5: Preserve existing task behavior**

Ensure that:
- current daily-report review chat requests still call `executePersistedDailyReportRun(...)`.
- current config-change behavior still works, but now through `IdentityUpdateDraft`-shaped logic.
- new task-delegation requests return a stable draft-style message instead of pretending the task already exists.

- [ ] **Step 6: Run tests**

Run: `bun test src/lib/agents/os.test.ts src/lib/agents/daily-report-review.test.ts`

Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add src/lib/agents/chat.ts src/lib/agents/service.ts src/lib/agents/os.test.ts src/lib/agents/daily-report-review.test.ts
git commit -m "feat: add digital employee os chat routing"
```

### Task 4: Wire the Chat API Through the New OS Layer

**Files:**
- Modify: `src/app/api/agents/[id]/chat/route.ts`
- Modify: `src/lib/agents/chat.ts`
- Modify: `e2e/agents.spec.ts`

- [ ] **Step 1: Add a failing API/E2E assertion**

Extend the existing Agent E2E to cover one admin-only OS flow, for example:
- open an agent chat as admin
- send: `你现在的身份改成销售管理助理`
- assert the assistant confirms a settings update rather than treating it as a report-analysis task

If E2E is too expensive for the first red test, add a narrow route-level test or log-driven assertion first, then finish with E2E.

- [ ] **Step 2: Run the verification to confirm failure**

Run:

```bash
TEST_AUTH_CONFIGURED=true \
PLAYWRIGHT_STORAGE_STATE=playwright/.auth/user.json \
bunx playwright test e2e/agents.spec.ts
```

Expected: FAIL because chat still lacks the new OS-aligned response path.

- [ ] **Step 3: Update the API route minimally**

Keep the route contract stable, but ensure it:
- routes all agent chat requests through the new OS-aware `handleAgentChatMessage(...)`
- preserves message persistence
- stores draft/config/system replies without breaking existing result payload behavior

- [ ] **Step 4: Run verification**

Run:

```bash
bun test src/lib/agents/os.test.ts src/lib/agents/daily-report-review.test.ts
bun run lint src/lib/agents src/app/api/agents e2e/agents.spec.ts
bun run build
TEST_AUTH_CONFIGURED=true \
PLAYWRIGHT_STORAGE_STATE=playwright/.auth/user.json \
bunx playwright test e2e/agents.spec.ts
```

Expected:
- bun tests PASS
- lint PASS
- build PASS
- Playwright PASS

- [ ] **Step 5: Commit**

```bash
git add src/app/api/agents/[id]/chat/route.ts src/lib/agents/chat.ts e2e/agents.spec.ts
git commit -m "feat: wire agent os through chat api"
```

### Task 5: Prepare the Next Slice Handoff

**Files:**
- Modify: `docs/superpowers/specs/2026-03-19-digital-employee-agent-os-prompt-protocol.md`
- Modify: `docs/superpowers/plans/2026-03-19-digital-employee-agent-os-foundation.md`

- [ ] **Step 1: Document what remains intentionally out of scope**

At the end of the prompt-protocol spec, add a short “Deferred to next slice” section covering:
- real memory read/write policies
- real task persistence and scheduler integration
- tool-decision schemas
- digital-employee list/detail UI refactor

- [ ] **Step 2: Mark the plan checkpoints**

Update this plan with any implementation notes learned during execution, but do not expand scope.

- [ ] **Step 3: Final verification**

Run:

```bash
git diff --stat
```

Expected: only the OS foundation files and their test/doc updates are present.

- [ ] **Step 4: Commit**

```bash
git add docs/superpowers/specs/2026-03-19-digital-employee-agent-os-prompt-protocol.md docs/superpowers/plans/2026-03-19-digital-employee-agent-os-foundation.md
git commit -m "docs: record digital employee os foundation scope"
```

## Verification Checklist

- [ ] `bun test src/lib/agents/os.test.ts src/lib/agents/daily-report-review.test.ts`
- [ ] `bun run lint src/lib/agents src/app/api/agents e2e/agents.spec.ts`
- [ ] `bun run build`
- [ ] `TEST_AUTH_CONFIGURED=true PLAYWRIGHT_STORAGE_STATE=playwright/.auth/user.json bunx playwright test e2e/agents.spec.ts`

## Notes for the Implementer

- Reuse the existing daily-report-review pipeline; do not rewrite it in this phase.
- Keep all new OS objects intentionally generic enough for future multi-digital-employee use, but do not build memory/task persistence prematurely.
- Prefer deterministic adapters around the current code before introducing a model-driven classifier.
- The main success criterion is architectural: all agent chat requests should have one reusable OS entry point before hitting template-specific logic.
