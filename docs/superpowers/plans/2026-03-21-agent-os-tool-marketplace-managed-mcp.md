# Agent OS Tool Marketplace And Managed MCP Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the first persisted installation and employee-tool-binding model for Agent OS so managed wrapper integrations can be governed by Agent OS before execution.

**Architecture:** Keep marketplace integration and tool catalog data code-seeded for v1, but persist org-level installations and employee-level tool bindings in the database. Add a policy gate inside Agent OS that resolves installations and bindings before external-tool execution, and validate the shape with one generic managed-integration seed rather than a full marketplace UI. Direct MCP support is deferred until the managed installation flow is stable.

**Tech Stack:** Bun, TypeScript, Next.js App Router, Drizzle ORM, existing digital employee runtime/service tests

**Phase Boundary:** This implementation plan targets `Managed Wrapper` integrations only. Do not add product or runtime behavior that implies current support for direct MCP installation.

---

## File Map

- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/db/schema.ts`
- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/drizzle/migrations/<timestamp>_agent_os_tool_installations.sql`
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/registry.ts`
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/registry.test.ts`
- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/marketplace.ts`
- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/marketplace.test.ts`
- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tool-governance.ts`
- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tool-governance.test.ts`
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/executor.ts`
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/service.ts`
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/service-runtime-hardening.test.ts`
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/runtime.test.ts`
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/2026-03-21-agent-os-tool-marketplace-managed-mcp-design.md`

## Task 1: Persist Installations And Employee Tool Bindings

**Files:**
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/db/schema.ts`
- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/drizzle/migrations/<timestamp>_agent_os_tool_installations.sql`
- Test: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tool-governance.test.ts`

- [ ] **Step 1: Write the failing test**

Create `tool-governance.test.ts` with a small read/write model test that expects:

```ts
expect(normalizeIntegrationInstallationRow(row)).toEqual({
  id: "install_1",
  orgId: "org_1",
  integrationKey: "external_messaging",
  status: "active",
  authMode: "oauth",
  config: { endpoint: "https://wrapper.example.com/mcp" },
  capabilityScope: ["external.message.send"],
  healthState: "ok",
});
```

Add a second assertion for tool bindings:

```ts
expect(normalizeDigitalEmployeeToolBindingRow(row)).toEqual({
  id: "binding_1",
  employeeId: "employee_1",
  installationId: "install_1",
  toolKey: "external.message.send",
  executionPolicy: "draft_only",
  triggerPolicy: "admin_only",
  status: "enabled",
});
```

- [ ] **Step 2: Run test to verify it fails**

Run:

```bash
bun test /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tool-governance.test.ts
```

Expected: FAIL because the governance module and schema helpers do not exist yet.

- [ ] **Step 3: Write minimal implementation**

In `schema.ts`, add two tables:

- `integrationInstallations`
- `digitalEmployeeToolBindings`

Suggested columns:

```ts
integrationInstallations:
  id
  orgId
  integrationKey
  status
  authMode
  config
  capabilityScope
  healthState
  lastError
  installedBy
  installedAt
  updatedAt

digitalEmployeeToolBindings:
  id
  employeeId
  orgId
  installationId
  toolKey
  status
  executionPolicy
  triggerPolicy
  createdBy
  createdAt
  updatedAt
```

In `tool-governance.ts`, add:

- row normalization helpers
- narrow types for installation state and binding policy

Do not implement query orchestration yet.

- [ ] **Step 4: Run test to verify it passes**

Run:

```bash
bun test /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tool-governance.test.ts
```

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/db/schema.ts /Users/tangzijun/CODE/_AI/enterprise-skills-platform/drizzle/migrations /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tool-governance.ts /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tool-governance.test.ts
git commit -m "feat: add agent os tool installation persistence"
```

## Task 2: Seed Marketplace Integration And Tool Catalog Metadata

**Files:**
- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/marketplace.ts`
- Test: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/marketplace.test.ts`
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/registry.ts`
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/registry.test.ts`

- [ ] **Step 1: Write the failing test**

Add tests asserting that:

- marketplace integrations include one generic managed integration card
- the tool catalog includes:
  - `external.message.send`
  - `external.report.fetch`
- `external.message.send` maps to:

```ts
{
  integrationKey: "external_messaging",
  providerType: "mcp",
  kind: "deliver",
  executionMode: "draft_then_execute",
}
```

- [ ] **Step 2: Run test to verify it fails**

Run:

```bash
bun test /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/marketplace.test.ts /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/registry.test.ts
```

Expected: FAIL because the marketplace module and managed integration catalog entries do not exist yet.

- [ ] **Step 3: Write minimal implementation**

Create `tools/marketplace.ts` with code-seeded integration metadata:

- one generic managed integration seed
- optional placeholders for future wrappers may be added only if it simplifies the model, but do not overbuild

Update `registry.ts` so tool definitions can carry:

- `integrationKey`
- `providerType: "platform" | "adapter" | "mcp"`
- current execution metadata

Add managed-wrapper tool entries:

- `external.message.send`
- `external.report.fetch`

Do not implement execution for them yet.

- [ ] **Step 4: Run test to verify it passes**

Run:

```bash
bun test /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/marketplace.test.ts /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/registry.test.ts
```

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/marketplace.ts /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/marketplace.test.ts /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/registry.ts /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/registry.test.ts
git commit -m "feat: seed agent os managed integration marketplace metadata"
```

## Task 3: Add The Installation/Binding Policy Gate

**Files:**
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tool-governance.ts`
- Test: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tool-governance.test.ts`

- [ ] **Step 1: Write the failing test**

Add tests for a policy resolver such as `resolveDigitalEmployeeToolEligibility(...)` covering:

```ts
it("allows execution when installation is active and the tool binding is enabled")
it("returns draft_only when binding policy is draft_only")
it("blocks execution when installation health is reauth_required")
it("blocks execution when the employee is not bound to the tool")
```

- [ ] **Step 2: Run test to verify it fails**

Run:

```bash
bun test /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tool-governance.test.ts
```

Expected: FAIL because the eligibility resolver does not exist yet.

- [ ] **Step 3: Write minimal implementation**

Add a small resolver returning:

```ts
type ToolEligibility =
  | { status: "allow_execute"; installationId: string }
  | { status: "draft_only"; installationId: string }
  | { status: "forbidden"; reason: string };
```

Rules for v1:

- installation must exist
- installation status must be `active`
- installation health must be `ok`
- tool binding must exist and be `enabled`
- `draft_only` binding downgrades execution
- `admin_only` binding should be expressible in the result, but do not yet wire full caller-role enforcement unless already available in the tested callsite

- [ ] **Step 4: Run test to verify it passes**

Run:

```bash
bun test /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tool-governance.test.ts
```

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tool-governance.ts /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tool-governance.test.ts
git commit -m "feat: add agent os tool installation policy gate"
```

## Task 4: Wire The Policy Gate Into External Tool Execution

**Files:**
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/executor.ts`
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/service.ts`
- Test: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/service-runtime-hardening.test.ts`
- Test: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/runtime.test.ts`

- [ ] **Step 1: Write the failing test**

Add service-level tests showing that an external tool execution is blocked when:

- the installation is missing
- the employee tool binding is missing
- the binding is `draft_only`

For the initial slice, reuse the existing `email.send` adapter-backed path as the integration-policy proof point rather than implementing full DingTalk execution.

- [ ] **Step 2: Run test to verify it fails**

Run:

```bash
bun test /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/service-runtime-hardening.test.ts /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/runtime.test.ts
```

Expected: FAIL because executor/service currently do not consult installation or binding state.

- [ ] **Step 3: Write minimal implementation**

Extend the external tool execution path so adapter- and MCP-backed tools can accept an Agent OS governance context:

- resolve installation + binding before dispatch
- block execution with a typed failure when governance conditions are not met
- allow `draft_only` to surface as blocked rather than executing

Keep this limited to external tools. Do not force platform tools through the same gate yet.

- [ ] **Step 4: Run test to verify it passes**

Run:

```bash
bun test /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/service-runtime-hardening.test.ts /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/runtime.test.ts
```

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/executor.ts /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/service.ts /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/service-runtime-hardening.test.ts /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/runtime.test.ts
git commit -m "feat: gate external digital employee tools with installation policy"
```

## Task 5: Add A Minimal Managed DingTalk Integration Skeleton

**Files:**
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/marketplace.ts`
- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/integrations/dingtalk-managed.ts`
- Test: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/marketplace.test.ts`

- [ ] **Step 1: Write the failing test**

Add tests expecting a DingTalk managed integration descriptor to expose:

```ts
{
  integrationKey: "dingtalk",
  integrationMode: "managed",
  installExperience: "guided",
}
```

And minimal setup metadata:

```ts
getDingTalkManagedSetupSchema().fields
```

should include required placeholders like:

- `clientId`
- `clientSecret`
- optional `robotCode` or equivalent placeholder

- [ ] **Step 2: Run test to verify it fails**

Run:

```bash
bun test /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/marketplace.test.ts
```

Expected: FAIL because the managed DingTalk integration descriptor does not exist yet.

- [ ] **Step 3: Write minimal implementation**

Create a non-executing managed DingTalk skeleton that only exposes:

- integration describe metadata
- setup schema
- placeholder setup status resolver

Do not attempt OAuth or actual MCP transport work in this slice.

- [ ] **Step 4: Run test to verify it passes**

Run:

```bash
bun test /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/marketplace.test.ts
```

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/integrations/dingtalk-managed.ts /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/marketplace.ts /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/marketplace.test.ts
git commit -m "feat: add managed dingtalk integration skeleton"
```

## Task 6: Full Verification And Design Note Update

**Files:**
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/2026-03-21-agent-os-tool-marketplace-managed-mcp-design.md`

- [ ] **Step 1: Run the targeted verification set**

Run:

```bash
bun test \
  /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/registry.test.ts \
  /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/marketplace.test.ts \
  /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tool-governance.test.ts \
  /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/tools/executor.test.ts \
  /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/email-delivery.test.ts \
  /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/runtime.test.ts \
  /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/service-runtime-hardening.test.ts
```

Expected: PASS

- [ ] **Step 2: Run build verification**

Run:

```bash
bun run build
```

Expected: PASS with only the known dynamic `headers` warnings for `/console/mcp/new`, `/console/skills/new`, and `/console/teams/new`.

- [ ] **Step 3: Update the spec note**

Add a short implementation status note to the design doc indicating:

- installation and binding are now persisted
- external tools are gated by Agent OS policy before execution
- DingTalk managed integration exists only as a guided-install skeleton in this slice

- [ ] **Step 4: Commit**

```bash
git add /Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/2026-03-21-agent-os-tool-marketplace-managed-mcp-design.md
git commit -m "docs: record agent os managed mcp implementation status"
```
