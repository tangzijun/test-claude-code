# Agent OS Management Console Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the first usable Agent OS management console by adding a platform-facing management application layer, a thin HTTP surface, and an initial `shadcn/ui`-based management UI shell.

**Architecture:** The implementation adds a new `agent-os-management-application` layer outside Agent OS, keeps `agent-os` as the source of runtime truth, and exposes management pages through a thin `agent-console` HTTP surface. UI consumes only platform management read models and does not depend directly on Agent OS adapters or persistence shapes.

**Tech Stack:** Next.js App Router, TypeScript strict mode, Bun, `shadcn/ui`, existing Agent OS application/adapters, Bun test.

---

## File Structure

### New Directories

- `src/lib/agent-os-management-application/`
  Platform-facing management use cases, ports, contracts, and read models.
- `src/app/api/agent-console/`
  Thin HTTP surface for management UI consumption.
- `src/app/(protected)/agent-console/` or existing protected console area equivalent
  Initial management UI shell and pages, using existing routing conventions for authenticated pages.

### New Files

- `src/lib/agent-os-management-application/index.ts`
- `src/lib/agent-os-management-application/contracts/actor.ts`
- `src/lib/agent-os-management-application/contracts/common.ts`
- `src/lib/agent-os-management-application/read-models/agent-list.ts`
- `src/lib/agent-os-management-application/read-models/workspace-shell.ts`
- `src/lib/agent-os-management-application/read-models/contacts.ts`
- `src/lib/agent-os-management-application/read-models/tasks.ts`
- `src/lib/agent-os-management-application/read-models/runs.ts`
- `src/lib/agent-os-management-application/ports/agent-os-management-query-port.ts`
- `src/lib/agent-os-management-application/ports/agent-os-management-command-port.ts`
- `src/lib/agent-os-management-application/ports/authorization-port.ts`
- `src/lib/agent-os-management-application/use-cases/list-manageable-agents.ts`
- `src/lib/agent-os-management-application/use-cases/get-agent-workspace-shell.ts`
- `src/lib/agent-os-management-application/use-cases/list-agent-contacts.ts`
- `src/lib/agent-os-management-application/use-cases/list-agent-tasks.ts`
- `src/lib/agent-os-management-application/use-cases/list-agent-runs.ts`
- `src/lib/agent-os-management-application/use-cases/get-agent-run-details.ts`
- `src/lib/agent-os-management-application/use-cases/list-agent-api-keys.ts`
- `src/lib/agent-os-management-application/use-cases/get-agent-settings.ts`
- `src/lib/agent-os-management-application/use-cases/*.test.ts`
- `src/app/api/agent-console/agents/route.ts`
- `src/app/api/agent-console/agents/[agentId]/workspace/route.ts`
- `src/app/api/agent-console/agents/[agentId]/contacts/route.ts`
- `src/app/api/agent-console/agents/[agentId]/tasks/route.ts`
- `src/app/api/agent-console/agents/[agentId]/runs/route.ts`
- `src/app/api/agent-console/agents/[agentId]/runs/[runId]/route.ts`
- `src/app/api/agent-console/agents/[agentId]/api-keys/route.ts`
- `src/app/api/agent-console/agents/[agentId]/settings/route.ts`
- Matching `route.test.ts` files for each new route
- Initial UI pages/components under the protected app route for:
  - Agent list
  - Agent workspace shell
  - Contacts tab
  - Tasks tab
  - Runs tab
  - API Keys tab
  - Settings tab

### Existing Files Likely To Modify

- `src/lib/agent-os-application/index.ts`
  Re-export or expose any existing stable use cases that the platform layer should consume.
- `src/lib/agent-os-adapters/persistence/drizzle/index.ts`
  Only if a thin Agent OS management query facade must be exposed from existing adapters.
- `src/app/...existing protected layout files...`
  To add navigation entry points into the Agent OS management console.
- `components.json` or existing `shadcn` component registry usage
  Only if required components are missing and need standard installation.

### Boundary Rule

Do **not** let `src/lib/agent-os-management-application/` import raw Drizzle schema files or write custom SQL. If a required Agent OS truth query does not exist, add a thin Agent OS-owned management query surface first.

## Delivery Sequence

Implement this in four slices:

1. management application foundation
2. Agent OS management query bridge
3. HTTP surface
4. first UI shell and tabs

Each slice should leave the codebase in a runnable, testable state.

## Task 1: Establish The Management Application Boundary

**Files:**
- Create: `src/lib/agent-os-management-application/index.ts`
- Create: `src/lib/agent-os-management-application/contracts/actor.ts`
- Create: `src/lib/agent-os-management-application/contracts/common.ts`
- Create: `src/lib/agent-os-management-application/ports/agent-os-management-query-port.ts`
- Create: `src/lib/agent-os-management-application/ports/agent-os-management-command-port.ts`
- Create: `src/lib/agent-os-management-application/ports/authorization-port.ts`
- Test: `src/lib/agent-os-management-application/index.test.ts`

- [ ] **Step 1: Write the failing boundary test**

Create a test that imports the package entrypoint and asserts the initial contracts and ports are exported.

```ts
import { describe, expect, it } from "bun:test";
import * as moduleUnderTest from "@/lib/agent-os-management-application";

describe("agent os management application exports", () => {
  it("exports the management boundary entrypoint", () => {
    expect(moduleUnderTest).toHaveProperty("listManageableAgents");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test src/lib/agent-os-management-application/index.test.ts`

Expected: FAIL because the module and export do not exist yet.

- [ ] **Step 3: Create the management application skeleton**

Define:

- a management actor contract with at least `userId`
- a shared paginated list shape
- query and command ports named around Agent OS management capabilities
- an application entrypoint that re-exports placeholder use cases

Keep these files small and type-first.

- [ ] **Step 4: Run test to verify the boundary exists**

Run: `bun test src/lib/agent-os-management-application/index.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/agent-os-management-application
git commit -m "feat: add agent os management application boundary"
```

## Task 2: Add Stable Management Read Models

**Files:**
- Create: `src/lib/agent-os-management-application/read-models/agent-list.ts`
- Create: `src/lib/agent-os-management-application/read-models/workspace-shell.ts`
- Create: `src/lib/agent-os-management-application/read-models/contacts.ts`
- Create: `src/lib/agent-os-management-application/read-models/tasks.ts`
- Create: `src/lib/agent-os-management-application/read-models/runs.ts`
- Create: `src/lib/agent-os-management-application/read-models/api-keys.ts`
- Create: `src/lib/agent-os-management-application/read-models/settings.ts`
- Test: `src/lib/agent-os-management-application/read-models/read-models.test.ts`

- [ ] **Step 1: Write the failing read-model test**

Add a test that asserts the read models can represent:

- Agent list cards
- workspace shell
- Contacts list + selected contact
- Tasks list
- Runs list + selected run

Use `expectTypeOf` if already used in the repo; otherwise use compile-time coverage by importing the types in tests.

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test src/lib/agent-os-management-application/read-models/read-models.test.ts`

Expected: FAIL because the read model files do not exist.

- [ ] **Step 3: Add the minimal read-model files**

Define stable management-facing types. Do **not** mirror raw `agent_os_*` tables and do **not** create component prop types.

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test src/lib/agent-os-management-application/read-models/read-models.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/agent-os-management-application/read-models
git commit -m "feat: add agent os management read models"
```

## Task 3: Add The First Agent OS Management Query Bridge

**Files:**
- Create or modify a thin Agent OS-owned management query facade under the existing Agent OS tree
- Likely create: `src/lib/agent-os-application/ports/management-query-port.ts`
- Likely create: `src/lib/agent-os-adapters/persistence/drizzle/agent-os-management-query-drizzle-adapter.ts`
- Likely modify: `src/lib/agent-os-adapters/persistence/drizzle/index.ts`
- Test: `src/lib/agent-os-adapters/persistence/drizzle/agent-os-management-query-drizzle-adapter.test.ts`

- [ ] **Step 1: Write the failing adapter test**

Cover the minimum queries needed for the first console slice:

- manageable Agent list summary
- workspace shell summary
- Contacts list summary
- Tasks list summary
- Runs list summary

Use the same style as existing Drizzle adapter tests in the Agent OS tree.

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test src/lib/agent-os-adapters/persistence/drizzle/agent-os-management-query-drizzle-adapter.test.ts`

Expected: FAIL because the adapter does not exist yet.

- [ ] **Step 3: Implement the minimal Agent OS query bridge**

Expose only truth-oriented queries owned by Agent OS. Keep page aggregation out of this adapter. It should answer Agent OS truth questions, not UI layout questions.

- [ ] **Step 4: Run the focused adapter tests**

Run: `bun test src/lib/agent-os-adapters/persistence/drizzle/agent-os-management-query-drizzle-adapter.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/agent-os-application src/lib/agent-os-adapters/persistence/drizzle
git commit -m "feat: add agent os management query facade"
```

## Task 4: Implement `listManageableAgents` And `getAgentWorkspaceShell`

**Files:**
- Create: `src/lib/agent-os-management-application/use-cases/list-manageable-agents.ts`
- Create: `src/lib/agent-os-management-application/use-cases/get-agent-workspace-shell.ts`
- Test: `src/lib/agent-os-management-application/use-cases/list-manageable-agents.test.ts`
- Test: `src/lib/agent-os-management-application/use-cases/get-agent-workspace-shell.test.ts`
- Modify: `src/lib/agent-os-management-application/index.ts`

- [ ] **Step 1: Write the failing use-case tests**

Cover:

- unauthorized actor is rejected
- authorized actor receives stable Agent list read model
- workspace shell returns Agent summary, navigation, and capabilities

- [ ] **Step 2: Run test to verify failure**

Run: `bun test src/lib/agent-os-management-application/use-cases/list-manageable-agents.test.ts src/lib/agent-os-management-application/use-cases/get-agent-workspace-shell.test.ts`

Expected: FAIL because the use cases are not implemented.

- [ ] **Step 3: Implement minimal orchestration**

Use the management query port and authorization port. Keep route-specific HTTP details out of these use cases.

- [ ] **Step 4: Run tests to verify pass**

Run: `bun test src/lib/agent-os-management-application/use-cases/list-manageable-agents.test.ts src/lib/agent-os-management-application/use-cases/get-agent-workspace-shell.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/agent-os-management-application
git commit -m "feat: add agent console workspace use cases"
```

## Task 5: Implement Contacts, Tasks, And Runs Use Cases

**Files:**
- Create: `src/lib/agent-os-management-application/use-cases/list-agent-contacts.ts`
- Create: `src/lib/agent-os-management-application/use-cases/list-agent-tasks.ts`
- Create: `src/lib/agent-os-management-application/use-cases/list-agent-runs.ts`
- Create: `src/lib/agent-os-management-application/use-cases/get-agent-run-details.ts`
- Test: matching `*.test.ts` files

- [ ] **Step 1: Write the failing use-case tests**

Cover:

- page read models are assembled from Agent OS truth queries
- filters pass through correctly
- run details split into `outcome`, `execution`, `memory`, and `audit`

- [ ] **Step 2: Run test to verify failure**

Run: `bun test src/lib/agent-os-management-application/use-cases/list-agent-contacts.test.ts src/lib/agent-os-management-application/use-cases/list-agent-tasks.test.ts src/lib/agent-os-management-application/use-cases/list-agent-runs.test.ts src/lib/agent-os-management-application/use-cases/get-agent-run-details.test.ts`

Expected: FAIL.

- [ ] **Step 3: Implement minimal mapping**

Assemble management read models only. Do not leak raw Agent OS persistence or runtime contract objects into the return shape.

- [ ] **Step 4: Run tests to verify pass**

Run: `bun test src/lib/agent-os-management-application/use-cases/list-agent-contacts.test.ts src/lib/agent-os-management-application/use-cases/list-agent-tasks.test.ts src/lib/agent-os-management-application/use-cases/list-agent-runs.test.ts src/lib/agent-os-management-application/use-cases/get-agent-run-details.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/agent-os-management-application
git commit -m "feat: add agent console contacts tasks and runs use cases"
```

## Task 6: Implement API Keys And Settings Use Cases

**Files:**
- Create: `src/lib/agent-os-management-application/use-cases/list-agent-api-keys.ts`
- Create: `src/lib/agent-os-management-application/use-cases/get-agent-settings.ts`
- Create: `src/lib/agent-os-management-application/use-cases/update-agent-settings.ts`
- Create: `src/lib/agent-os-management-application/use-cases/revoke-agent-api-key.ts`
- Test: matching `*.test.ts` files

- [ ] **Step 1: Write the failing use-case tests**

Cover:

- API key list shape
- revocation authorization
- settings load
- settings update authorization and mapping

- [ ] **Step 2: Run test to verify failure**

Run: `bun test src/lib/agent-os-management-application/use-cases/list-agent-api-keys.test.ts src/lib/agent-os-management-application/use-cases/get-agent-settings.test.ts src/lib/agent-os-management-application/use-cases/update-agent-settings.test.ts src/lib/agent-os-management-application/use-cases/revoke-agent-api-key.test.ts`

Expected: FAIL.

- [ ] **Step 3: Implement minimal orchestration**

Keep Settings scoped to Agent self-configuration only. Do not move contact/task/integration concerns into this use case.

- [ ] **Step 4: Run tests to verify pass**

Run: `bun test src/lib/agent-os-management-application/use-cases/list-agent-api-keys.test.ts src/lib/agent-os-management-application/use-cases/get-agent-settings.test.ts src/lib/agent-os-management-application/use-cases/update-agent-settings.test.ts src/lib/agent-os-management-application/use-cases/revoke-agent-api-key.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/agent-os-management-application
git commit -m "feat: add agent console api key and settings use cases"
```

## Task 7: Add The Thin HTTP Surface

**Files:**
- Create: `src/app/api/agent-console/agents/route.ts`
- Create: `src/app/api/agent-console/agents/route.test.ts`
- Create: `src/app/api/agent-console/agents/[agentId]/workspace/route.ts`
- Create: `src/app/api/agent-console/agents/[agentId]/workspace/route.test.ts`
- Create: `src/app/api/agent-console/agents/[agentId]/contacts/route.ts`
- Create: `src/app/api/agent-console/agents/[agentId]/contacts/route.test.ts`
- Create: `src/app/api/agent-console/agents/[agentId]/tasks/route.ts`
- Create: `src/app/api/agent-console/agents/[agentId]/tasks/route.test.ts`
- Create: `src/app/api/agent-console/agents/[agentId]/runs/route.ts`
- Create: `src/app/api/agent-console/agents/[agentId]/runs/route.test.ts`
- Create: `src/app/api/agent-console/agents/[agentId]/runs/[runId]/route.ts`
- Create: `src/app/api/agent-console/agents/[agentId]/runs/[runId]/route.test.ts`
- Create: `src/app/api/agent-console/agents/[agentId]/api-keys/route.ts`
- Create: `src/app/api/agent-console/agents/[agentId]/api-keys/route.test.ts`
- Create: `src/app/api/agent-console/agents/[agentId]/settings/route.ts`
- Create: `src/app/api/agent-console/agents/[agentId]/settings/route.test.ts`

- [ ] **Step 1: Write the failing route tests**

Follow the style already used in:

- `src/app/api/agent-os/agents/[agentId]/contacts/route.test.ts`
- `src/app/api/agent-os/agents/[agentId]/api-keys/route.test.ts`

Cover:

- unauthenticated requests
- unauthorized manager requests
- success cases
- basic invalid input cases

- [ ] **Step 2: Run the route tests to verify failure**

Run: `bun test src/app/api/agent-console/agents/route.test.ts src/app/api/agent-console/agents/[agentId]/workspace/route.test.ts src/app/api/agent-console/agents/[agentId]/contacts/route.test.ts src/app/api/agent-console/agents/[agentId]/tasks/route.test.ts src/app/api/agent-console/agents/[agentId]/runs/route.test.ts src/app/api/agent-console/agents/[agentId]/runs/[runId]/route.test.ts src/app/api/agent-console/agents/[agentId]/api-keys/route.test.ts src/app/api/agent-console/agents/[agentId]/settings/route.test.ts`

Expected: FAIL because the routes do not exist yet.

- [ ] **Step 3: Implement thin route handlers**

Each route should:

- get the session user
- parse params/query
- delegate immediately to a platform application use case
- serialize the returned read model

Do not add orchestration logic to routes.

- [ ] **Step 4: Run the route tests to verify pass**

Run the same command as Step 2.

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app/api/agent-console src/lib/agent-os-management-application
git commit -m "feat: add agent console management routes"
```

## Task 8: Build The Agent List Page

**Files:**
- Create the protected page entry for the Agent list in the existing app route structure
- Create UI components for:
  - page header
  - search/filter toolbar
  - Agent card grid
- Add a page-level data fetcher that calls `/api/agent-console/agents`
- Add page or component tests if the repo already uses them for app UI units

- [ ] **Step 1: Write the failing UI test or page smoke test**

At minimum, cover:

- list renders Agent cards
- create button appears
- search/filter controls render

If there is no existing React component test pattern, add a narrow render test for the top-level list component instead of a page test.

- [ ] **Step 2: Run test to verify failure**

Run the narrowest relevant test command for the chosen UI test location.

Expected: FAIL.

- [ ] **Step 3: Implement the page with pure `shadcn/ui` composition**

Use:

- `Card`
- `Badge`
- `Button`
- `Input`
- `Select`

Do not introduce custom styling helpers or bespoke CSS.

- [ ] **Step 4: Run test to verify pass**

Run the same command as Step 2.

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app src/components
git commit -m "feat: add agent console agent list page"
```

## Task 9: Build The Agent Workspace Shell

**Files:**
- Create the Agent workspace page route in the protected app tree
- Create a workspace shell component with:
  - back link
  - Agent header
  - tabs
- Connect the shell to `/api/agent-console/agents/[agentId]/workspace`
- Add tests for shell rendering and tab visibility

- [ ] **Step 1: Write the failing shell test**

Cover:

- Agent summary is rendered
- tabs include `Contacts`, `Tasks`, `Runs`, `Integrations`, `API Keys`, `Settings`
- back link is visible

- [ ] **Step 2: Run test to verify failure**

Run the focused UI test command for the workspace shell component/page.

Expected: FAIL.

- [ ] **Step 3: Implement the shell**

Use `Tabs`, `Card`, `Badge`, and standard layout components only.

- [ ] **Step 4: Run test to verify pass**

Run the same command as Step 2.

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app src/components
git commit -m "feat: add agent console workspace shell"
```

## Task 10: Build The First Three Tabs

**Files:**
- Contacts tab page/component files
- Tasks tab page/component files
- Runs tab page/component files
- Any small shared list/detail panel components needed for these tabs
- Matching UI tests

- [ ] **Step 1: Write the failing Contacts tab test**

Cover:

- list renders
- selection shows detail panel
- contact memory and related data sections render

- [ ] **Step 2: Run test to verify failure**

Run the Contacts tab test command.

Expected: FAIL.

- [ ] **Step 3: Implement Contacts tab**

Use list + detail layout with existing `shadcn/ui` primitives only.

- [ ] **Step 4: Run test to verify pass**

Run the same Contacts tab test command.

Expected: PASS.

- [ ] **Step 5: Write the failing Tasks tab test**

Cover:

- task list renders
- target contact and recent execution summary render
- detail panel actions render

- [ ] **Step 6: Run test to verify failure**

Run the Tasks tab test command.

Expected: FAIL.

- [ ] **Step 7: Implement Tasks tab**

Keep it focused on long-lived task state, not run diagnostics.

- [ ] **Step 8: Run test to verify pass**

Run the same Tasks tab test command.

Expected: PASS.

- [ ] **Step 9: Write the failing Runs tab test**

Cover:

- run list renders
- filters render
- detail panel sections include `Outcome`, `Execution`, `Memory`, `Audit`

- [ ] **Step 10: Run test to verify failure**

Run the Runs tab test command.

Expected: FAIL.

- [ ] **Step 11: Implement Runs tab**

Render management read models only; do not bind UI directly to Agent OS contracts.

- [ ] **Step 12: Run test to verify pass**

Run the same Runs tab test command.

Expected: PASS.

- [ ] **Step 13: Commit**

```bash
git add src/app src/components
git commit -m "feat: add agent console contacts tasks and runs tabs"
```

## Task 11: Build API Keys And Settings Tabs

**Files:**
- API Keys tab page/component files
- Settings tab page/component files
- Matching UI tests

- [ ] **Step 1: Write the failing API Keys tab test**

Cover:

- list renders
- create key action is present
- revoke action is present

- [ ] **Step 2: Run test to verify failure**

Run the API Keys tab test command.

Expected: FAIL.

- [ ] **Step 3: Implement API Keys tab**

Use `Card`, `Button`, `Badge`, and dialog/modal primitives only.

- [ ] **Step 4: Run test to verify pass**

Run the same API Keys tab test command.

Expected: PASS.

- [ ] **Step 5: Write the failing Settings tab test**

Cover:

- `Basic`
- `Persona`
- `Runtime Rules`
- `Danger Zone`

- [ ] **Step 6: Run test to verify failure**

Run the Settings tab test command.

Expected: FAIL.

- [ ] **Step 7: Implement Settings tab**

Do not move non-settings concerns into this form.

- [ ] **Step 8: Run test to verify pass**

Run the same Settings tab test command.

Expected: PASS.

- [ ] **Step 9: Commit**

```bash
git add src/app src/components
git commit -m "feat: add agent console api keys and settings tabs"
```

## Task 12: Add Integrations Tab

**Files:**
- Integrations tab page/component files
- Integration detail components
- Matching UI tests

- [ ] **Step 1: Write the failing Integrations tab test**

Cover:

- installed integrations section renders
- tools and bindings section renders
- integration item actions render

- [ ] **Step 2: Run test to verify failure**

Run the Integrations tab test command.

Expected: FAIL.

- [ ] **Step 3: Implement Integrations tab**

Preserve the three-layer distinction:

- installation
- tool inventory
- binding policy

Do not flatten these into one generic table.

- [ ] **Step 4: Run test to verify pass**

Run the same Integrations tab test command.

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app src/components
git commit -m "feat: add agent console integrations tab"
```

## Task 13: Final Verification

**Files:**
- No new files expected

- [ ] **Step 1: Run the focused management application and route tests**

Run:

```bash
bun test src/lib/agent-os-management-application \
  src/lib/agent-os-adapters/persistence/drizzle/agent-os-management-query-drizzle-adapter.test.ts \
  src/app/api/agent-console
```

Expected: PASS.

- [ ] **Step 2: Run the focused UI tests**

Run the selected UI/component tests added for the management console.

Expected: PASS.

- [ ] **Step 3: Run the production build**

Run:

```bash
bun run build
```

Expected: PASS. Existing unrelated warnings may remain, but there must be no new Agent OS management build failures.

- [ ] **Step 4: Review changed files**

Run:

```bash
git status --short
git diff --stat
```

Expected: only intended management console and support files are changed.

- [ ] **Step 5: Commit**

```bash
git add src docs
git commit -m "feat: add agent os management console foundation"
```

## Notes

- Keep the first UI release strictly on `shadcn/ui` composition. Do not add a custom visual system.
- If Agent OS lacks a management truth query, add it on the Agent OS side first instead of reading `agent_os_*` tables from the platform layer.
- Do not collapse `Tasks` and `Runs` into one page model.
- Do not add a top-level `Memory` tab in this phase.
- Do not push workspace-shell or page-aggregation concepts into Agent OS core.
