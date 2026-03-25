# Agent-Scoped Managed MCP Integration Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the current org-scoped managed integration model with an agent-scoped managed MCP installation model centered on `agent_os_integrations`, `agent_os_integration_tools`, and agent-owned tool bindings.

**Architecture:** Keep the managed wrapper concept, but move installation truth and tool governance fully into Agent OS. Rework the persistence layer first, then refit the integration service and API surfaces to consume the new agent-scoped model while keeping `user` as the only shared platform principal.

**Tech Stack:** Bun, Next.js App Router, TypeScript strict, Drizzle ORM, MySQL 8, Bun test

---

## File Map

### New files

- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/drizzle/agent-os-migrations/0002_agent_scoped_managed_mcp.sql`
- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/persistence/drizzle/agent-os-managed-integrations-drizzle-adapter.ts`
- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/persistence/drizzle/agent-os-managed-integrations-drizzle-adapter.test.ts`
- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-application/ports/agent-os-managed-integrations-port.ts`
- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-application/use-cases/list-agent-integrations.ts`
- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-application/use-cases/install-agent-integration.ts`
- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-application/use-cases/recheck-agent-integration.ts`
- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-application/use-cases/update-agent-tool-binding.ts`
- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-application/use-cases/list-agent-integrations.test.ts`
- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-application/use-cases/install-agent-integration.test.ts`
- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-application/use-cases/recheck-agent-integration.test.ts`
- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-application/use-cases/update-agent-tool-binding.test.ts`
- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/app/api/agent-os/agents/[agentId]/integrations/route.ts`
- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/app/api/agent-os/agents/[agentId]/integrations/[integrationId]/route.ts`
- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/app/api/agent-os/agents/[agentId]/integrations/[integrationId]/recheck/route.ts`
- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/app/api/agent-os/agents/[agentId]/integrations/[integrationId]/tools/[toolId]/route.ts`
- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/app/api/agent-os/agents/[agentId]/integrations/route.test.ts`
- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/app/api/agent-os/agents/[agentId]/integrations/[integrationId]/route.test.ts`
- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/app/api/agent-os/agents/[agentId]/integrations/[integrationId]/recheck/route.test.ts`
- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/app/api/agent-os/agents/[agentId]/integrations/[integrationId]/tools/[toolId]/route.test.ts`

### Existing files to modify

- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/persistence/drizzle/agent-os-schema.ts`
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/persistence/drizzle/index.ts`
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/index.ts`
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/http/contracts.ts`
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/http/openapi.ts`
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-application/index.ts`
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-application/ports/index` if introduced by existing export pattern
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/scripts/verify-agent-os-migration.ts`
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/scripts/finalize-agent-os-migration-ledger.ts`
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-os-http-api-contract.md`

### Existing old-system files to retire from this path

- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/persistence/drizzle/agent-os-schema.test.ts`
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/persistence/drizzle/import-boundaries.test.ts`

## Task 1: Replace Agent OS managed integration schema with agent-scoped tables

**Files:**
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/persistence/drizzle/agent-os-schema.ts`
- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/drizzle/agent-os-migrations/0002_agent_scoped_managed_mcp.sql`
- Test: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/persistence/drizzle/agent-os-schema.test.ts`

- [ ] **Step 1: Write the failing schema test**

Add assertions that:
- `agent_os_integrations` exists
- `agent_os_integration_tools` exists
- `agent_os_tool_bindings` now references `agent_os_integrations` or `agent_os_integration_tools`
- `org_id` and `installation_id` no longer exist on Agent OS integration-governance tables

- [ ] **Step 2: Run test to verify it fails**

Run:
```bash
bun test /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/persistence/drizzle/agent-os-schema.test.ts
```

Expected:
- FAIL because the old schema still uses `agent_os_service_bindings`, org-scoped fields, and `integration_installations`

- [ ] **Step 3: Implement the new schema shape**

In `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/persistence/drizzle/agent-os-schema.ts`:
- remove `agentOsServiceBindings`
- replace current `agentOsToolBindings` shape with the new agent-scoped model
- add:
  - `agentOsIntegrations`
  - `agentOsIntegrationTools`
  - updated `agentOsToolBindings`

Recommended minimum fields:

`agentOsIntegrations`
- `id`
- `agentId`
- `integrationKey`
- `providerKind`
- `installMode`
- `config`
- `credentialState`
- `status`
- `installationState`
- `healthState`
- `lastError`
- `lastCheckedAt`
- `authStateToken`
- `authStartedAt`
- `authorizedAt`
- `installedBy`
- `createdAt`
- `updatedAt`

`agentOsIntegrationTools`
- `id`
- `integrationId`
- `toolKey`
- `toolName`
- `toolKind`
- `riskLevel`
- `executionMode`
- `supportsImmediateExecution`
- `rawDescriptor`
- `syncedAt`

`agentOsToolBindings`
- `id`
- `agentId`
- `integrationId`
- `integrationToolId`
- `status`
- `executionPolicy`
- `triggerPolicy`
- `createdBy`
- `createdAt`
- `updatedAt`

- [ ] **Step 4: Generate and inspect migration**

Run:
```bash
export DATABASE_URL='mysql://...'
bunx drizzle-kit generate --config=/Users/tangzijun/CODE/_AI/enterprise-skills-platform/drizzle.agent-os.config.ts
```

Expected:
- new migration file generated under `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/drizzle/agent-os-migrations/`
- SQL reflects new tables and removal/replacement of old Agent OS integration-governance tables

- [ ] **Step 5: Hand-edit migration if Drizzle generates unsafe transitional SQL**

Make the migration safe for an already existing `agent_os_*` lineage:
- avoid accidental destructive SQL that drops unrelated runtime tables
- preserve `agent_os_agents`, `agent_os_contacts`, `agent_os_runs`, `agent_os_messages`, `agent_os_api_keys`
- scope changes to managed integration tables only

- [ ] **Step 6: Run schema test to verify it passes**

Run:
```bash
bun test /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/persistence/drizzle/agent-os-schema.test.ts
```

Expected:
- PASS

- [ ] **Step 7: Commit**

```bash
git add /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/persistence/drizzle/agent-os-schema.ts /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/persistence/drizzle/agent-os-schema.test.ts /Users/tangzijun/CODE/_AI/enterprise-skills-platform/drizzle/agent-os-migrations
git commit -m "feat: add agent-scoped managed mcp schema"
```

## Task 2: Add persistence adapter for agent-scoped integrations

**Files:**
- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/persistence/drizzle/agent-os-managed-integrations-drizzle-adapter.ts`
- Test: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/persistence/drizzle/agent-os-managed-integrations-drizzle-adapter.test.ts`
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/persistence/drizzle/index.ts`

- [ ] **Step 1: Write failing adapter tests**

Cover:
- list integrations for one agent
- create one integration installation
- upsert tool catalog snapshot
- update integration health/setup state
- enable/disable one tool binding
- recheck marks missing tools disabled instead of deleting rows

- [ ] **Step 2: Run tests to verify they fail**

Run:
```bash
bun test /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/persistence/drizzle/agent-os-managed-integrations-drizzle-adapter.test.ts
```

Expected:
- FAIL because the adapter does not exist yet

- [ ] **Step 3: Implement adapter with one responsibility**

In `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/persistence/drizzle/agent-os-managed-integrations-drizzle-adapter.ts`, implement focused methods such as:
- `listAgentIntegrations`
- `getAgentIntegration`
- `installAgentIntegration`
- `syncAgentIntegrationTools`
- `recheckAgentIntegration`
- `updateAgentToolBinding`

Keep wrapper-facing fetch logic out of this file. This file should persist agent-scoped truth only.

- [ ] **Step 4: Expose adapter from the Drizzle composition root**

Update `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/persistence/drizzle/index.ts`
so the factory can provide the new managed integration adapter.

- [ ] **Step 5: Run adapter tests to verify they pass**

Run:
```bash
bun test /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/persistence/drizzle/agent-os-managed-integrations-drizzle-adapter.test.ts /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/persistence/drizzle/*.test.ts
```

Expected:
- PASS

- [ ] **Step 6: Commit**

```bash
git add /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/persistence/drizzle/agent-os-managed-integrations-drizzle-adapter.ts /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/persistence/drizzle/agent-os-managed-integrations-drizzle-adapter.test.ts /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/persistence/drizzle/index.ts
git commit -m "feat: add agent-scoped managed integration persistence adapter"
```

## Task 3: Define application ports and use cases for agent-scoped integration lifecycle

**Files:**
- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-application/ports/agent-os-managed-integrations-port.ts`
- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-application/use-cases/list-agent-integrations.ts`
- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-application/use-cases/install-agent-integration.ts`
- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-application/use-cases/recheck-agent-integration.ts`
- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-application/use-cases/update-agent-tool-binding.ts`
- Test: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-application/use-cases/*.test.ts`
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-application/index.ts`

- [ ] **Step 1: Write failing use-case tests**

Cover:
- listing integrations for an agent
- installing an integration by agent
- rechecking wrapper status and syncing tool snapshot
- updating one tool binding policy

Use fake ports; do not hit the DB in these tests.

- [ ] **Step 2: Run tests to verify they fail**

Run:
```bash
bun test /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-application/use-cases/list-agent-integrations.test.ts /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-application/use-cases/install-agent-integration.test.ts /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-application/use-cases/recheck-agent-integration.test.ts /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-application/use-cases/update-agent-tool-binding.test.ts
```

Expected:
- FAIL because the new ports/use cases do not exist yet

- [ ] **Step 3: Implement minimal application ports**

Define a port that encapsulates:
- install integration
- list integrations
- recheck integration
- update tool bindings

Keep route/auth/HTTP concerns out of this port.

- [ ] **Step 4: Implement use cases**

Each use case should:
- accept agent/user scoped input
- delegate wrapper inspection and persistence through ports
- return application-level result objects suitable for route adapters

Do not couple use cases directly to legacy digital employee integration services.

- [ ] **Step 5: Export the new use cases**

Update `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-application/index.ts`.

- [ ] **Step 6: Run tests to verify they pass**

Run:
```bash
bun test /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-application/use-cases/*.test.ts
```

Expected:
- PASS

- [ ] **Step 7: Commit**

```bash
git add /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-application/ports/agent-os-managed-integrations-port.ts /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-application/use-cases /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-application/index.ts
git commit -m "feat: add agent-scoped integration use cases"
```

## Task 4: Add Agent OS integration management HTTP contracts and API routes

**Files:**
- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/app/api/agent-os/agents/[agentId]/integrations/route.ts`
- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/app/api/agent-os/agents/[agentId]/integrations/[integrationId]/route.ts`
- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/app/api/agent-os/agents/[agentId]/integrations/[integrationId]/recheck/route.ts`
- Create: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/app/api/agent-os/agents/[agentId]/integrations/[integrationId]/tools/[toolId]/route.ts`
- Test: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/app/api/agent-os/agents/[agentId]/integrations/*.test.ts`
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/http/contracts.ts`
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/http/openapi.ts`
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/index.ts`

- [ ] **Step 1: Write failing route tests**

Cover:
- `GET /api/agent-os/agents/:agentId/integrations`
- `POST /api/agent-os/agents/:agentId/integrations`
- `GET /api/agent-os/agents/:agentId/integrations/:integrationId`
- `POST /api/agent-os/agents/:agentId/integrations/:integrationId/recheck`
- `PATCH /api/agent-os/agents/:agentId/integrations/:integrationId/tools/:toolId`
- unauthorized
- forbidden
- invalid request
- not found

- [ ] **Step 2: Run tests to verify they fail**

Run:
```bash
bun test '/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/app/api/agent-os/agents/[agentId]/integrations/route.test.ts' '/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/app/api/agent-os/agents/[agentId]/integrations/[integrationId]/route.test.ts' '/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/app/api/agent-os/agents/[agentId]/integrations/[integrationId]/recheck/route.test.ts' '/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/app/api/agent-os/agents/[agentId]/integrations/[integrationId]/tools/[toolId]/route.test.ts'
```

Expected:
- FAIL because routes/contracts do not exist yet

- [ ] **Step 3: Add precise HTTP contracts**

In `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/http/contracts.ts`, define:
- request bodies
- success bodies
- route response unions
- error bodies

Keep the same contract style used by existing Agent OS contacts/messages/api-keys routes.

- [ ] **Step 4: Implement routes**

Use:
- station login + agent admin check for management routes
- Agent OS application use cases
- no page work

Keep route files thin.

- [ ] **Step 5: Update OpenAPI projection**

Extend `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/http/openapi.ts`
with the new integration routes and schemas.

- [ ] **Step 6: Run tests to verify they pass**

Run:
```bash
bun test '/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/app/api/agent-os/agents/[agentId]/integrations/route.test.ts' '/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/app/api/agent-os/agents/[agentId]/integrations/[integrationId]/route.test.ts' '/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/app/api/agent-os/agents/[agentId]/integrations/[integrationId]/recheck/route.test.ts' '/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/app/api/agent-os/agents/[agentId]/integrations/[integrationId]/tools/[toolId]/route.test.ts' /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/http/openapi.test.ts
```

Expected:
- PASS

- [ ] **Step 7: Commit**

```bash
git add /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/app/api/agent-os/agents/[agentId]/integrations /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/http/contracts.ts /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/http/openapi.ts /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/index.ts
git commit -m "feat: add agent integration management api"
```

## Task 5: Remove Agent OS dependence on org-scoped managed installation truth

**Files:**
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/persistence/drizzle/import-boundaries.test.ts`
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-os-http-api-contract.md`
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/scripts/verify-agent-os-migration.ts`
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/scripts/finalize-agent-os-migration-ledger.ts`

- [ ] **Step 1: Add failing boundary assertions**

Assert that Agent OS persistence code no longer treats:
- `integration_installations`
- org-scoped `service_bindings`

as the Agent OS source of truth.

- [ ] **Step 2: Run tests to verify they fail**

Run:
```bash
bun test /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/persistence/drizzle/import-boundaries.test.ts
```

Expected:
- FAIL before boundary cleanup is complete

- [ ] **Step 3: Update migration verification scripts**

Extend the scripts to verify:
- new managed integration tables exist
- required foreign keys exist
- ledger remains healthy

- [ ] **Step 4: Update contract/spec docs**

Update `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-os-http-api-contract.md`
so the API docs reflect the new integration endpoints and agent-scoped ownership.

- [ ] **Step 5: Run boundary and script tests**

Run:
```bash
bun test /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/persistence/drizzle/import-boundaries.test.ts /Users/tangzijun/CODE/_AI/enterprise-skills-platform/scripts/verify-agent-os-migration.test.ts /Users/tangzijun/CODE/_AI/enterprise-skills-platform/scripts/finalize-agent-os-migration-ledger.test.ts
```

Expected:
- PASS

- [ ] **Step 6: Commit**

```bash
git add /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/persistence/drizzle/import-boundaries.test.ts /Users/tangzijun/CODE/_AI/enterprise-skills-platform/scripts/verify-agent-os-migration.ts /Users/tangzijun/CODE/_AI/enterprise-skills-platform/scripts/finalize-agent-os-migration-ledger.ts /Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-os-http-api-contract.md
git commit -m "refactor: remove org-scoped managed integration truth from agent os"
```

## Task 6: Real migration and live validation

**Files:**
- Modify: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/drizzle/agent-os-migrations/0002_agent_scoped_managed_mcp.sql` if needed after dry-run
- Use: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/scripts/verify-agent-os-migration.ts`

- [ ] **Step 1: Dry-run migration review**

Read the final `0002` SQL and confirm:
- it only changes Agent OS managed integration tables
- it does not touch legacy `digital_employee_*`
- it does not touch unrelated `agent_os_*` runtime tables

- [ ] **Step 2: Apply migration to the target database**

Run:
```bash
export DATABASE_URL='mysql://...'
bunx drizzle-kit migrate --config=/Users/tangzijun/CODE/_AI/enterprise-skills-platform/drizzle.agent-os.config.ts
```

Expected:
- migration completes
- `__drizzle_migrations_agent_os` ledger includes the new migration row

- [ ] **Step 3: Run migration verification**

Run:
```bash
export DATABASE_URL='mysql://...'
bun /Users/tangzijun/CODE/_AI/enterprise-skills-platform/scripts/verify-agent-os-migration.ts
```

Expected:
- `ok: true`

- [ ] **Step 4: Perform live validation**

Validate:
- create one agent-scoped integration installation
- recheck one integration
- list integration tools
- enable one tool binding
- verify rows land in the new Agent OS tables

- [ ] **Step 5: Run final build**

Run:
```bash
bun run build
```

Expected:
- successful build

- [ ] **Step 6: Commit**

```bash
git add /Users/tangzijun/CODE/_AI/enterprise-skills-platform/drizzle/agent-os-migrations /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-application /Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/app/api/agent-os /Users/tangzijun/CODE/_AI/enterprise-skills-platform/scripts
git commit -m "feat: move managed mcp ownership to agent scope"
```

