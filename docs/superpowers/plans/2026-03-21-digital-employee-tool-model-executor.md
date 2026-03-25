# Digital Employee Tool Model Executor Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Introduce a minimal unified tool model and executor contract so adapter-backed actions can stop being service-level special cases.

**Architecture:** Keep the current runtime and service behavior intact, but upgrade the tool registry schema with stable execution metadata and add a thin executor layer that dispatches by provider type. Migrate only `email.send` onto the executor path first, leaving existing platform actions in place until the contract is proven.

**Tech Stack:** Bun, TypeScript, Next.js App Router, existing digital employee runtime/service tests

---

## File Map

- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/executor.ts`
- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/executor.test.ts`
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/registry.ts`
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/registry.test.ts`
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/email-delivery.ts`
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/service.ts`
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/service-runtime-hardening.test.ts`
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/runtime.test.ts`

## Task 1: Expand The Tool Registry Schema

**Files:**
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/registry.ts`
- Test: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/registry.test.ts`

- [ ] **Step 1: Write the failing test**

Add assertions that `findDigitalEmployeeToolDefinition("email.send")` exposes:

```ts
expect(findDigitalEmployeeToolDefinition("email.send")).toMatchObject({
  providerType: "adapter",
  kind: "deliver",
  sideEffectLevel: "external",
  executionMode: "draft_then_execute",
  supportsImmediateExecution: true,
  producesRunAudit: true,
});
```

Add a second assertion that `task.create` remains a platform tool:

```ts
expect(findDigitalEmployeeToolDefinition("task.create")).toMatchObject({
  providerType: "platform",
  kind: "write",
  sideEffectLevel: "internal",
});
```

- [ ] **Step 2: Run test to verify it fails**

Run:

```bash
bun test /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/registry.test.ts
```

Expected: FAIL because the new metadata fields do not exist yet.

- [ ] **Step 3: Write minimal implementation**

Extend the registry definition shape with these fields:

```ts
providerType: "platform" | "adapter" | "mcp";
kind: "read" | "write" | "deliver" | "governance";
sideEffectLevel: "none" | "internal" | "external";
executionMode: "direct" | "draft_then_execute" | "approval_required";
supportsImmediateExecution: boolean;
producesRunAudit: boolean;
```

Map the current built-in tools as follows:

- `task.create` -> `platform`, `write`, `internal`, `draft_then_execute`
- `task.update` -> `platform`, `write`, `internal`, `draft_then_execute`
- `persona.update` -> `platform`, `governance`, `internal`, `draft_then_execute`
- `email.send` -> `adapter`, `deliver`, `external`, `draft_then_execute`
- `task.execute` -> `platform`, `write`, `internal`, `direct`

Do not change `resolveDigitalEmployeeToolPromptContexts` output yet beyond reading from the new field names if needed.

- [ ] **Step 4: Run test to verify it passes**

Run:

```bash
bun test /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/registry.test.ts
```

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/registry.ts /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/registry.test.ts
git commit -m "refactor: expand digital employee tool registry metadata"
```

## Task 2: Add A Minimal Tool Executor Contract

**Files:**
- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/executor.ts`
- Test: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/executor.test.ts`
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/email-delivery.ts`

- [ ] **Step 1: Write the failing test**

Add executor tests for these three behaviors:

```ts
it("dispatches adapter tools through the registered adapter executor", async () => {
  // email.send -> adapter executor called once with payload
});

it("returns blocked for unknown tools", async () => {
  // unknown.tool -> blocked result
});

it("fails when an adapter-backed tool has no registered executor", async () => {
  // email.send without adapter executor -> throw descriptive error
});
```

- [ ] **Step 2: Run test to verify it fails**

Run:

```bash
bun test /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/executor.test.ts
```

Expected: FAIL because the executor module does not exist yet.

- [ ] **Step 3: Write minimal implementation**

Create `executor.ts` with:

```ts
export type ExecuteDigitalEmployeeToolInput = {
  toolKey: string;
  employeeId: string;
  taskId?: string | null;
  runId?: string | null;
  triggeredBy: string | null;
  triggeredAt: Date;
  payload: Record<string, unknown>;
};

export type ExecuteDigitalEmployeeToolResult = {
  status: "completed" | "blocked";
  summary: string;
  payload: Record<string, unknown> | null;
};
```

Add thin registration helpers for adapter-backed tool executors. For the first version:

- only support `providerType === "adapter"`
- look up tool metadata through `findDigitalEmployeeToolDefinition`
- call the registered adapter executor for `email.send`
- throw a descriptive error when an adapter tool exists but no executor is registered
- return `{ status: "blocked", summary: "Unknown tool", payload: null }` for unknown tools

Refactor `email-delivery.ts` so the email delivery adapter is just one adapter-backed implementation behind this contract. Do not add a real provider.

- [ ] **Step 4: Run test to verify it passes**

Run:

```bash
bun test /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/executor.test.ts /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/email-delivery.test.ts
```

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/executor.ts /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/executor.test.ts /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/email-delivery.ts /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/email-delivery.test.ts
git commit -m "feat: add digital employee tool executor contract"
```

## Task 3: Move Email Tool Execution Behind The Executor

**Files:**
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/service.ts`
- Test: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/service-runtime-hardening.test.ts`

- [ ] **Step 1: Write the failing test**

Add or adjust service hardening assertions so they verify the service calls the tool executor path rather than directly calling `sendDigitalEmployeeEmail`.

Target behaviors:

```ts
it("executes email.send through the adapter tool executor for manual runs", async () => {
  // expect adapter executor called with toolKey: "email.send"
});

it("executes email.send through the adapter tool executor for scheduler runs", async () => {
  // same assertion for executeDueDigitalEmployeeTasks
});
```

- [ ] **Step 2: Run test to verify it fails**

Run:

```bash
bun test /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/service-runtime-hardening.test.ts
```

Expected: FAIL because `service.ts` still calls the delivery helper directly.

- [ ] **Step 3: Write minimal implementation**

In `service.ts`:

- replace the direct `sendDigitalEmployeeEmail(...)` call inside `maybeDeliverDigitalEmployeeTaskEmail(...)`
- instead call `executeDigitalEmployeeTool(...)` with:

```ts
{
  toolKey: "email.send",
  employeeId: input.employeeId,
  taskId: input.taskId,
  triggeredBy: input.triggeredBy,
  triggeredAt: input.triggeredAt,
  payload: {
    goal: input.goal,
    targetAudience: input.targetAudience,
    executionSource: input.executionSource,
  },
}
```

- keep the return shape compatible with existing `DigitalEmployeeEmailDeliveryResult`
- keep failure semantics unchanged: adapter errors still flow into existing `task_execution_failed` handling

- [ ] **Step 4: Run test to verify it passes**

Run:

```bash
bun test /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/service-runtime-hardening.test.ts /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/runtime.test.ts
```

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/service.ts /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/service-runtime-hardening.test.ts /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/runtime.test.ts
git commit -m "refactor: route digital employee email delivery through tool executor"
```

## Task 4: Run Integration-Level Verification

**Files:**
- Test only

- [ ] **Step 1: Run the targeted digital employee suites**

Run:

```bash
bun test \
  /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/registry.test.ts \
  /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/executor.test.ts \
  /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/email-delivery.test.ts \
  /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/runtime.test.ts \
  /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/service-runtime-hardening.test.ts \
  /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/service-read-model.test.ts \
  /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/components/digital-employees/chat-result.test.ts \
  /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/components/digital-employees/digital-employee-task-list.test.ts \
  /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/components/digital-employees/list-formatters.test.ts
```

Expected: PASS

- [ ] **Step 2: Run build verification**

Run:

```bash
bun run build
```

Expected: PASS with only the existing dynamic `headers` warnings for `/console/mcp/new`, `/console/skills/new`, and `/console/teams/new`.

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "test: verify digital employee tool executor integration"
```

## Task 5: Document The Deferred Follow-Up

**Files:**
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/2026-03-21-digital-employee-runtime-hardening-handoff.md`

- [ ] **Step 1: Record the next tool-execution direction**

Add a short note that:

- `email.send` now uses the unified tool executor contract
- real outbound email remains deferred
- the next adapter-backed action should be `dingtalk.message.send`

- [ ] **Step 2: Commit**

```bash
git add /Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/2026-03-21-digital-employee-runtime-hardening-handoff.md
git commit -m "docs: record next digital employee adapter-backed tool work"
```
