# Multi-Org Agent Model Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refactor the app from a single-org, team-mediated skill platform into a multi-org enterprise agent platform where agents belong directly to orgs, conversations belong to agents, and billing is attributed through agent ownership.

**Architecture:** Keep the existing physical schema and route structure stable where possible, but move runtime behavior to explicit org-scoped resource ownership. Treat the current `skills` domain as the transitional `agent` domain, add org attribution to resources, remove team and MCP runtime dependencies, and migrate chat/billing to `conversation -> agent -> org` attribution.

**Tech Stack:** Next.js 16 App Router, Bun, TypeScript, Drizzle ORM, MySQL, better-auth, Vercel AI SDK.

---

## File Map

### Schema and migrations
- Modify: `drizzle/migrations/*` (new migration files for multi-org membership, agent ownership, conversation attribution, role expansion, team/MCP removal)
- Modify: `src/lib/db/schema.ts`

### Org auth and membership
- Modify: `src/lib/org-auth.ts`
- Modify: `src/lib/org-check.ts`
- Modify: `src/lib/auth-server.ts`
- Create: `src/lib/org-member.ts`

### Billing and attribution
- Modify: `src/lib/billing/service.ts`
- Modify: `src/lib/billing/subscription.ts`
- Modify: `src/lib/billing/recharge.ts`
- Modify: `src/lib/ai/usage-logger.ts`

### Chat and conversations
- Modify: `src/app/api/chat/route.ts`
- Modify: `src/app/api/conversations/route.ts`
- Modify: `src/lib/skills/prompt-builder.ts`
- Modify: `src/lib/ai/input-snapshot.ts`

### Org and agent APIs
- Modify: `src/app/api/orgs/route.ts`
- Modify: `src/app/api/orgs/mine/route.ts`
- Modify: `src/app/api/orgs/register/route.ts`
- Modify: `src/app/api/orgs/[id]/account/route.ts`
- Modify: `src/app/api/orgs/[id]/members/route.ts`
- Modify: `src/app/api/orgs/[id]/members/[userId]/route.ts`
- Modify: `src/app/api/orgs/[id]/transactions/route.ts`
- Modify: `src/app/api/skills/route.ts`
- Modify: `src/app/api/skills/[id]/route.ts`
- Modify: `src/app/api/skills/list/route.ts`
- Modify: `src/app/api/skills/console/route.ts`
- Modify: `src/app/api/skills/generate/route.ts`

### Frontend routes and views
- Modify: `src/proxy.ts`
- Modify: `src/app/console/layout.tsx`
- Modify: `src/app/console/page.tsx`
- Modify: `src/app/console/settings/page.tsx`
- Modify: `src/components/skills/skills-list.tsx`
- Modify: `src/components/skills/skill-card.tsx`
- Modify: `src/components/skills/skill-form.tsx`
- Modify: `src/components/skill-management/skill-manager.tsx`
- Modify: `src/components/chat/agent-sidebar.tsx`
- Modify: `src/components/org-account/org-account-dashboard.tsx`
- Modify: `src/components/transaction-history/transaction-history.tsx`
- Modify: `src/components/user-management/user-manager.tsx`
- Create: `src/app/orgs/[orgId]/layout.tsx`
- Create: `src/app/orgs/[orgId]/agents/page.tsx`
- Create: `src/app/orgs/[orgId]/agents/[agentId]/page.tsx`
- Create: `src/app/orgs/[orgId]/conversations/page.tsx`
- Create: `src/app/orgs/[orgId]/conversations/[conversationId]/page.tsx`
- Create: `src/app/orgs/[orgId]/members/page.tsx`
- Create: `src/app/orgs/[orgId]/billing/page.tsx`

### Removal targets
- Delete: `src/lib/team-auth.ts`
- Delete: `src/app/api/teams/route.ts`
- Delete: `src/app/api/teams/[id]/route.ts`
- Delete: `src/app/api/teams/[id]/members/[userId]/route.ts`
- Delete: `src/app/api/teams/[id]/members/[userId]/role/route.ts`
- Delete: `src/app/api/teams/[id]/skills/route.ts`
- Delete: `src/app/api/teams/[id]/skills/[skillId]/route.ts`
- Delete: `src/app/api/teams/[id]/mcp-servers/route.ts`
- Delete: `src/app/api/teams/[id]/mcp-servers/[serverId]/route.ts`
- Delete: `src/app/api/mcp-servers/route.ts`
- Delete: `src/app/api/mcp-servers/[id]/route.ts`
- Delete: `src/app/console/teams/page.tsx`
- Delete: `src/app/console/teams/**`
- Delete: `src/app/console/mcp/**`

### Tests
- Modify: `src/app/api/chat/route.test.ts`
- Modify: `e2e/auth.spec.ts`
- Create: `e2e/org-routing.spec.ts`
- Create: `e2e/agent-management.spec.ts`
- Create: `e2e/multi-org-billing.spec.ts`

## Task 1: Prepare schema for multi-org membership and agent ownership

**Files:**
- Modify: `src/lib/db/schema.ts`
- Create: `drizzle/migrations/0023_multi_org_agent_ownership.sql`
- Modify: `drizzle/migrations/meta/_journal.json`

- [ ] **Step 1: Write migration-first schema assertions in a scratch checklist**

Document expected end state before editing:
- `org_members` no longer has `userId` unique
- `org_members` has unique `(orgId, userId)`
- `org_members.role` supports `agent_admin`
- `skills` has `orgId` and no `teamId`
- `conversations` has `agentId` and `orgId`
- `ai_usage_logs` has `agentId`

- [ ] **Step 2: Add failing schema expectations to the migration review notes**

Run: `rg -n "orgMembers =|skills =|conversations =|aiUsageLogs =" src/lib/db/schema.ts`
Expected: current schema is missing at least one required field or constraint.

- [ ] **Step 3: Update `src/lib/db/schema.ts` with the new transitional model**

Implement:
- remove `orgMembers.userId.unique()`
- add composite unique `(orgId, userId)`
- widen org role comment/types to `owner | admin | agent_admin | member`
- add `skills.orgId`
- remove `skills.teamId`
- add `conversations.agentId`
- add `conversations.orgId`
- add `aiUsageLogs.agentId`

- [ ] **Step 4: Create migration `drizzle/migrations/0023_multi_org_agent_ownership.sql`**

Include SQL for:
- dropping the single-user unique constraint on `org_members`
- adding composite unique constraint
- adding new columns
- backfilling `skills.org_id` from current owner membership
- backfilling `conversations.org_id` and `conversations.agent_id` from existing `skill_id`
- backfilling `ai_usage_logs.agent_id` via existing `conversation_id`/`message_id` linkage where possible

- [ ] **Step 5: Run typecheck on schema-only changes**

Run: `bun run lint`
Expected: no new schema/type errors.

- [ ] **Step 6: Commit the schema groundwork**

```bash
git add src/lib/db/schema.ts drizzle/migrations/0023_multi_org_agent_ownership.sql drizzle/migrations/meta/_journal.json
git commit -m "feat: prepare multi-org agent ownership schema"
```

## Task 2: Replace single-org inference helpers with org-scoped membership helpers

**Files:**
- Modify: `src/lib/org-auth.ts`
- Modify: `src/lib/org-check.ts`
- Create: `src/lib/org-member.ts`
- Test: `src/app/api/chat/route.test.ts`

- [ ] **Step 1: Write failing unit coverage for org-scoped membership lookup**

Add tests covering:
- user with memberships in two orgs
- role checks for `member`, `agent_admin`, `admin`, `owner`
- rejection when resource org mismatches route org

- [ ] **Step 2: Run focused tests and confirm failure**

Run: `bun test src/app/api/chat/route.test.ts`
Expected: failure because helpers still assume one org per user.

- [ ] **Step 3: Create `src/lib/org-member.ts`**

Implement focused helpers:
- `getOrgMembership(userId, orgId)`
- `listOrgMemberships(userId)`
- `requireOrgMember(userId, orgId)`
- `hasAgentManagePermission(role)`
- `hasOrgManagePermission(role)`

- [ ] **Step 4: Rewrite `src/lib/org-auth.ts` to use explicit org context**

Replace current owner-only logic with:
- `getOrgRole(userId, orgId)` supporting all four roles
- `requireOrgRole(userId, orgId, roles)`
- `requireOrgOwnerOrAdmin(orgId)` using org membership instead of single-org assumptions

- [ ] **Step 5: Simplify `src/lib/org-check.ts`**

Keep only route-gating checks that answer:
- does user belong to at least one org?
- does user belong to a specific org?

- [ ] **Step 6: Run tests again**

Run: `bun test src/app/api/chat/route.test.ts`
Expected: helper-related tests pass.

- [ ] **Step 7: Commit auth helper refactor**

```bash
git add src/lib/org-auth.ts src/lib/org-check.ts src/lib/org-member.ts src/app/api/chat/route.test.ts
git commit -m "refactor: add org-scoped membership helpers"
```

## Task 3: Make conversations belong to agents and orgs

**Files:**
- Modify: `src/app/api/conversations/route.ts`
- Modify: `src/lib/db/schema.ts`
- Test: `src/app/api/chat/route.test.ts`

- [ ] **Step 1: Write failing tests for conversation creation under explicit org context**

Cover:
- creating a conversation requires `orgId` and `agentId`
- agent must belong to route org
- user must be a member of route org
- conversation stores `agentId` and `orgId`

- [ ] **Step 2: Run focused tests and verify failure**

Run: `bun test src/app/api/chat/route.test.ts`
Expected: failure because conversation creation still accepts `skillId` only.

- [ ] **Step 3: Refactor `src/app/api/conversations/route.ts`**

Implement:
- read `orgId` from route or request body transitional path
- require `agentId`
- validate membership in `orgId`
- validate agent belongs to `orgId`
- create conversation with `agentId`, `orgId`, `userId`, `model`
- disallow switching agent after creation

- [ ] **Step 4: Keep a transitional compatibility read path**

Where needed, map old `skillId` input to `agentId` with a deprecation comment so the UI can migrate incrementally.

- [ ] **Step 5: Re-run tests**

Run: `bun test src/app/api/chat/route.test.ts`
Expected: conversation attribution tests pass.

- [ ] **Step 6: Commit conversation ownership change**

```bash
git add src/app/api/conversations/route.ts src/app/api/chat/route.test.ts
git commit -m "feat: make conversations org and agent scoped"
```

## Task 4: Refactor chat and usage logging to bill through conversation org ownership

**Files:**
- Modify: `src/app/api/chat/route.ts`
- Modify: `src/lib/ai/usage-logger.ts`
- Modify: `src/lib/billing/service.ts`
- Test: `src/app/api/chat/route.test.ts`

- [ ] **Step 1: Add failing tests for billing attribution from conversations**

Cover:
- chat uses `conversation.orgId`, not `user -> org`
- usage log stores `agentId`
- chat rejects access if user is not a member of `conversation.orgId`
- chat no longer depends on team or MCP access paths

- [ ] **Step 2: Run focused tests and confirm failure**

Run: `bun test src/app/api/chat/route.test.ts`
Expected: failure because chat still calls `getOrgForUser()` and team/MCP logic.

- [ ] **Step 3: Remove single-org billing inference from `src/lib/billing/service.ts`**

Deprecate or delete:
- `getOrgForUser(userId)` from runtime call sites

Keep:
- `checkBalance(orgId)`
- `deductCost({ orgId, ... })`

- [ ] **Step 4: Refactor `src/app/api/chat/route.ts`**

Implement:
- load conversation first
- use `conversation.orgId` for balance checks and logging
- load agent from `conversation.agentId`
- remove `getUserTeamIds` usage
- remove all MCP server loading and tool injection code
- keep built-in tools only if still needed; otherwise strip tool path completely

- [ ] **Step 5: Update `src/lib/ai/usage-logger.ts`**

Add `agentId` to usage records and pass it from chat and agent-generation flows.

- [ ] **Step 6: Re-run focused tests**

Run: `bun test src/app/api/chat/route.test.ts`
Expected: billing attribution tests pass.

- [ ] **Step 7: Commit chat attribution refactor**

```bash
git add src/app/api/chat/route.ts src/lib/ai/usage-logger.ts src/lib/billing/service.ts src/app/api/chat/route.test.ts
git commit -m "refactor: bill chat through conversation org ownership"
```

## Task 5: Refactor agent CRUD to enterprise ownership and agent-admin permissions

**Files:**
- Modify: `src/app/api/skills/route.ts`
- Modify: `src/app/api/skills/[id]/route.ts`
- Modify: `src/app/api/skills/list/route.ts`
- Modify: `src/app/api/skills/console/route.ts`
- Modify: `src/components/skills/skills-list.tsx`
- Modify: `src/components/skills/skill-form.tsx`
- Modify: `src/components/skill-management/skill-manager.tsx`
- Test: `e2e/agent-management.spec.ts`

- [ ] **Step 1: Write failing e2e scenarios for org-scoped agent visibility and management**

Cover:
- members can see all org agents
- members cannot create/edit/delete agents
- agent_admin can create/edit/delete agents
- admin and owner can create/edit/delete agents

- [ ] **Step 2: Run the new e2e file and confirm failure**

Run: `bunx playwright test e2e/agent-management.spec.ts`
Expected: failure because current routes and permissions are still personal/team based.

- [ ] **Step 3: Update agent list/query APIs**

Refactor list endpoints to:
- require explicit `orgId`
- return all agents in that org
- stop filtering by personal ownership or team membership

- [ ] **Step 4: Update write APIs**

Refactor create/update/delete to:
- require explicit `orgId`
- set `skills.orgId`
- set `skills.userId` as creator metadata
- require `owner/admin/agent_admin`

- [ ] **Step 5: Update UI components**

Refactor skill-facing components to:
- read current org from route context
- stop rendering team/private ownership language
- render agent management actions based on org role

- [ ] **Step 6: Re-run e2e coverage**

Run: `bunx playwright test e2e/agent-management.spec.ts`
Expected: pass.

- [ ] **Step 7: Commit agent management refactor**

```bash
git add src/app/api/skills/route.ts src/app/api/skills/[id]/route.ts src/app/api/skills/list/route.ts src/app/api/skills/console/route.ts src/components/skills/skills-list.tsx src/components/skills/skill-form.tsx src/components/skill-management/skill-manager.tsx e2e/agent-management.spec.ts
git commit -m "feat: scope agent management to org roles"
```

## Task 6: Move billing and org-account flows to explicit org routes

**Files:**
- Modify: `src/lib/billing/subscription.ts`
- Modify: `src/lib/billing/recharge.ts`
- Modify: `src/app/api/orgs/[id]/account/route.ts`
- Modify: `src/app/api/orgs/[id]/transactions/route.ts`
- Modify: `src/components/org-account/org-account-dashboard.tsx`
- Modify: `src/components/transaction-history/transaction-history.tsx`
- Test: `e2e/multi-org-billing.spec.ts`

- [ ] **Step 1: Write failing e2e coverage for multi-org billing isolation**

Cover:
- user in two orgs sees different balances by route org
- recharge/subscription endpoints validate against route org membership
- agent_admin cannot access billing actions
- admin/owner can access billing actions

- [ ] **Step 2: Run e2e and confirm failure**

Run: `bunx playwright test e2e/multi-org-billing.spec.ts`
Expected: failure because billing helpers still infer org by user.

- [ ] **Step 3: Refactor billing membership helpers**

Change recharge/subscription helpers to accept explicit `orgId` and validate the current user against that org.

- [ ] **Step 4: Refactor org account dashboards**

Ensure all billing fetches and actions are route-org scoped.

- [ ] **Step 5: Re-run billing e2e tests**

Run: `bunx playwright test e2e/multi-org-billing.spec.ts`
Expected: pass.

- [ ] **Step 6: Commit billing route refactor**

```bash
git add src/lib/billing/subscription.ts src/lib/billing/recharge.ts src/app/api/orgs/[id]/account/route.ts src/app/api/orgs/[id]/transactions/route.ts src/components/org-account/org-account-dashboard.tsx src/components/transaction-history/transaction-history.tsx e2e/multi-org-billing.spec.ts
git commit -m "refactor: scope billing flows to explicit org routes"
```

## Task 7: Introduce org-scoped pages and route entry flow

**Files:**
- Modify: `src/proxy.ts`
- Modify: `src/app/console/layout.tsx`
- Modify: `src/app/console/page.tsx`
- Modify: `src/app/console/settings/page.tsx`
- Create: `src/app/orgs/[orgId]/layout.tsx`
- Create: `src/app/orgs/[orgId]/agents/page.tsx`
- Create: `src/app/orgs/[orgId]/agents/[agentId]/page.tsx`
- Create: `src/app/orgs/[orgId]/conversations/page.tsx`
- Create: `src/app/orgs/[orgId]/conversations/[conversationId]/page.tsx`
- Create: `src/app/orgs/[orgId]/members/page.tsx`
- Create: `src/app/orgs/[orgId]/billing/page.tsx`
- Test: `e2e/org-routing.spec.ts`

- [ ] **Step 1: Write failing e2e coverage for org selection and route isolation**

Cover:
- user with multiple orgs can enter either org
- org pages only show route-org data
- direct navigation to a non-member org returns forbidden/redirect

- [ ] **Step 2: Run e2e and confirm failure**

Run: `bunx playwright test e2e/org-routing.spec.ts`
Expected: failure because console/chat still assume global context.

- [ ] **Step 3: Add org route layouts and pages**

Start with thin wrappers around existing components to reduce risk.

- [ ] **Step 4: Update `src/proxy.ts`**

Make login gating support:
- user with no orgs -> org onboarding
- user with orgs -> org picker or last-org redirect
- no more single-binding redirect behavior

- [ ] **Step 5: Re-run routing e2e tests**

Run: `bunx playwright test e2e/org-routing.spec.ts`
Expected: pass.

- [ ] **Step 6: Commit org route migration**

```bash
git add src/proxy.ts src/app/console/layout.tsx src/app/console/page.tsx src/app/console/settings/page.tsx src/app/orgs/[orgId]/layout.tsx src/app/orgs/[orgId]/agents/page.tsx src/app/orgs/[orgId]/agents/[agentId]/page.tsx src/app/orgs/[orgId]/conversations/page.tsx src/app/orgs/[orgId]/conversations/[conversationId]/page.tsx src/app/orgs/[orgId]/members/page.tsx src/app/orgs/[orgId]/billing/page.tsx e2e/org-routing.spec.ts
git commit -m "feat: add org-scoped application routes"
```

## Task 8: Remove team and MCP runtime behavior

**Files:**
- Delete: `src/lib/team-auth.ts`
- Delete: `src/app/api/teams/route.ts`
- Delete: `src/app/api/teams/[id]/route.ts`
- Delete: `src/app/api/teams/[id]/members/[userId]/route.ts`
- Delete: `src/app/api/teams/[id]/members/[userId]/role/route.ts`
- Delete: `src/app/api/teams/[id]/skills/route.ts`
- Delete: `src/app/api/teams/[id]/skills/[skillId]/route.ts`
- Delete: `src/app/api/teams/[id]/mcp-servers/route.ts`
- Delete: `src/app/api/teams/[id]/mcp-servers/[serverId]/route.ts`
- Delete: `src/app/api/mcp-servers/route.ts`
- Delete: `src/app/api/mcp-servers/[id]/route.ts`
- Delete: `src/app/console/teams/**`
- Delete: `src/app/console/mcp/**`
- Modify: `src/app/api/chat/route.ts`
- Test: `bun run lint`

- [ ] **Step 1: Remove imports and runtime call sites first**

Delete references to team membership and MCP loading before deleting leaf files.

- [ ] **Step 2: Run lint to identify remaining dead references**

Run: `bun run lint`
Expected: failures pointing to remaining team/MCP imports.

- [ ] **Step 3: Delete team and MCP files**

Remove files only after runtime references are gone.

- [ ] **Step 4: Re-run lint and targeted tests**

Run: `bun run lint && bun test src/app/api/chat/route.test.ts`
Expected: pass.

- [ ] **Step 5: Commit domain cleanup**

```bash
git add -A
git commit -m "refactor: remove team and mcp concepts"
```

## Task 9: Final verification and rollout checklist

**Files:**
- Modify: `README.md`
- Modify: `AGENTS.md`
- Test: `e2e/auth.spec.ts`
- Test: `e2e/org-routing.spec.ts`
- Test: `e2e/agent-management.spec.ts`
- Test: `e2e/multi-org-billing.spec.ts`

- [ ] **Step 1: Update project docs to match the new domain model**

Document:
- multi-org membership
- no team layer
- no MCP layer
- org-scoped agent and conversation model

- [ ] **Step 2: Run core e2e suite**

Run:
```bash
bunx playwright test e2e/auth.spec.ts e2e/org-routing.spec.ts e2e/agent-management.spec.ts e2e/multi-org-billing.spec.ts
```
Expected: all pass.

- [ ] **Step 3: Run full lint pass**

Run: `bun run lint`
Expected: pass.

- [ ] **Step 4: Run production build**

Run: `bun run build`
Expected: build succeeds with no route or type errors.

- [ ] **Step 5: Commit final docs and verification fixes**

```bash
git add README.md AGENTS.md
git commit -m "docs: update multi-org enterprise agent model"
```

## Execution Notes

- Do not persist a selected current org on the `user` table.
- Use cookie/session only for "last visited org" convenience redirects.
- Do not retain creator-based special edit rights for agents.
- Do not preserve team or MCP compatibility shims once replacement behavior is live.
- Do not allow conversation agent reassignment after creation.
- Treat legacy `skill` naming as a transitional implementation detail only.

## Review Note

A dedicated subagent review loop is recommended by the workflow, but this session is operating under a no-delegation constraint unless explicitly requested by the user. Perform manual plan review before execution if subagent review remains unavailable.
