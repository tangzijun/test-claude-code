# Agent OS Contact Runtime And External API Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the digital employee runtime around `Contact` as the only runtime subject in external-message flows, then expose a contact-first external runtime API protected by `Agent API Key`.

**Architecture:** Keep `DigitalEmployee / Persona / Contact / Task / Memory / Tool / Run` as the core object model, with `Conversation` as an internal thread container only. Move `Agent API Key` fully into the transport/auth layer, add `contact-resolver` and `contact-access-policy` into the runtime chain, and expose external runtime routes around `Contact -> Message -> RunSummary`.

**Tech Stack:** Next.js App Router, TypeScript, Bun, Drizzle ORM, MySQL, Vercel AI SDK

---

## File Structure

### Core runtime contract

- Modify: `src/lib/digital-employees/os-types.ts`
  - Remove runtime-level `actor` usage from external-message flow contracts.
  - Define `currentContact`, `agent/contact` memory partitions, clarification/blocking status support.
- Modify: `src/lib/digital-employees/runtime/context-loader.ts`
  - Load runtime context around `currentContact`.
- Modify: `src/lib/digital-employees/runtime/input-router.ts`
  - Keep conversation/task/event trigger routing, but make it contact-centric.
- Modify: `src/lib/digital-employees/runtime/policy-guard.ts`
  - Replace old admin/member assumptions with contact permission checks where needed.
- Modify: `src/lib/digital-employees/runtime/run-recorder.ts`
  - Ensure `Run.contactId` is first-class and persisted consistently.
- Modify: `src/lib/digital-employees/os-prompts/build-system-prompt.ts`
  - Remove `actor` prompt injection for external-message flows; inject `currentContact` plus split memory sections.

### Runtime services

- Modify: `src/lib/digital-employees/service.ts`
  - Add contact-first runtime entrypoints.
  - Add contact lookup, contact permission checks, conversation lookup/create, scoped memory loading, and external runtime helpers.
- Create: `src/lib/digital-employees/contact-resolver.ts`
  - Resolve `targetContact` from message text into structured resolution results.
- Create: `src/lib/digital-employees/contact-access-policy.ts`
  - Enforce `chat_use_self`, `memory_use_self`, `task_create_self`, `target_other_contacts`, `view_other_contacts`.

### Persistence

- Modify: `src/lib/db/schema.ts`
  - Finalize `digital_employee_contacts`, `digital_employee_conversations`, `digital_employee_runs.contactId`, `digital_employee_memories.scope/contactId`, and `digital_employee_chat_messages.conversationId/contactId`.
- Create: `drizzle/migrations/<next>_add_agent_api_keys_and_contact_permissions.sql`
  - Add `agent_api_keys`.
  - Add contact permissions storage to `digital_employee_contacts`.

### External runtime API

- Create: `src/lib/digital-employees/external-auth.ts`
  - Validate `Agent API Key`, resolve `agentId`, and attach request auth context.
- Create: `src/app/api/external/contacts/route.ts`
  - `POST /contacts`, `GET /contacts`
- Create: `src/app/api/external/contacts/[contactId]/route.ts`
  - `GET /contacts/:contactId`, optional `PATCH`
- Create: `src/app/api/external/contacts/[contactId]/messages/route.ts`
  - Sync message endpoint
- Create: `src/app/api/external/contacts/[contactId]/messages/stream/route.ts`
  - Streaming message endpoint
- Create: `src/app/api/external/runs/[runId]/route.ts`
  - Run summary lookup

### Tests

- Modify: `src/lib/digital-employees/runtime.test.ts`
  - Cover contact-only runtime subject and split memory.
- Create: `src/lib/digital-employees/contact-resolver.test.ts`
  - Cover resolved / not_found / ambiguous / incomplete.
- Create: `src/lib/digital-employees/contact-access-policy.test.ts`
  - Cover permission combinations and disclosure behavior.
- Modify: `src/lib/digital-employees/service.test.ts`
  - Cover memory scope persistence, task target contact semantics, conversation container behavior.
- Create: `src/app/api/external/contacts/route.test.ts`
- Create: `src/app/api/external/contacts/[contactId]/messages/route.test.ts`
- Create: `src/app/api/external/contacts/[contactId]/messages/stream/route.test.ts`
- Create: `src/app/api/external/runs/[runId]/route.test.ts`

## Task 1: Finalize Runtime Contract Around `currentContact`

**Files:**
- Modify: `src/lib/digital-employees/os-types.ts`
- Modify: `src/lib/digital-employees/runtime/context-loader.ts`
- Modify: `src/lib/digital-employees/os-prompts/build-system-prompt.ts`
- Test: `src/lib/digital-employees/runtime.test.ts`
- Test: `src/lib/digital-employees/kernel.test.ts`

- [ ] **Step 1: Write failing tests for contact-only runtime subject**

Add tests proving:
- external-message runtime input does not require a separate `actor`
- `currentContact` is injected into runtime prompt context
- memory stays split into `agentSummaries` and `contactSummaries`

- [ ] **Step 2: Run tests to verify they fail**

Run: `bun test src/lib/digital-employees/runtime.test.ts src/lib/digital-employees/kernel.test.ts`
Expected: FAIL because runtime types and prompt builder still assume old subject shape.

- [ ] **Step 3: Write minimal implementation**

Implement:
- `currentContact`-centric runtime types
- prompt builder updates
- context-loader updates
- minimal compatibility glue in service/runtime entrypoints

- [ ] **Step 4: Run tests to verify they pass**

Run: `bun test src/lib/digital-employees/runtime.test.ts src/lib/digital-employees/kernel.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/digital-employees/os-types.ts src/lib/digital-employees/runtime/context-loader.ts src/lib/digital-employees/os-prompts/build-system-prompt.ts src/lib/digital-employees/runtime.test.ts src/lib/digital-employees/kernel.test.ts
git commit -m "refactor: make contact the runtime subject"
```

## Task 2: Add Contact Permissions And Contact-Scoped Persistence

**Files:**
- Modify: `src/lib/db/schema.ts`
- Create: `drizzle/migrations/<next>_add_agent_api_keys_and_contact_permissions.sql`
- Modify: `src/lib/digital-employees/types.ts`
- Modify: `src/lib/digital-employees/service.test.ts`

- [ ] **Step 1: Write failing tests for contact permissions and scoped persistence**

Add tests covering:
- contact permissions storage
- `Memory.scope = agent|contact`
- `Run.contactId`
- `Task.targetContactId`

- [ ] **Step 2: Run tests to verify they fail**

Run: `bun test src/lib/digital-employees/service.test.ts`
Expected: FAIL because schema/types/helpers do not fully support the new fields.

- [ ] **Step 3: Write minimal implementation**

Implement:
- contact permissions in schema/types
- `agent_api_keys` table
- any missing helper changes for `scope/contactId/targetContactId`
- migration SQL matching the schema

- [ ] **Step 4: Run tests to verify they pass**

Run: `bun test src/lib/digital-employees/service.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/db/schema.ts drizzle/migrations src/lib/digital-employees/types.ts src/lib/digital-employees/service.test.ts
git commit -m "feat: add contact permissions and runtime auth persistence"
```

## Task 3: Implement `contact-resolver`

**Files:**
- Create: `src/lib/digital-employees/contact-resolver.ts`
- Create: `src/lib/digital-employees/contact-resolver.test.ts`
- Modify: `src/lib/digital-employees/service.ts`

- [ ] **Step 1: Write the failing resolver tests**

Cover:
- `resolved`
- `not_found`
- `ambiguous`
- `incomplete`
- delivery-target email requirement checks

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test src/lib/digital-employees/contact-resolver.test.ts`
Expected: FAIL because resolver does not exist.

- [ ] **Step 3: Write minimal implementation**

Implement a focused resolver that:
- searches Agent contacts
- matches by stable user-facing identifiers
- returns structured resolution results
- never performs execution or truth rendering

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test src/lib/digital-employees/contact-resolver.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/digital-employees/contact-resolver.ts src/lib/digital-employees/contact-resolver.test.ts src/lib/digital-employees/service.ts
git commit -m "feat: add contact resolver for runtime target resolution"
```

## Task 4: Implement `contact-access-policy`

**Files:**
- Create: `src/lib/digital-employees/contact-access-policy.ts`
- Create: `src/lib/digital-employees/contact-access-policy.test.ts`
- Modify: `src/lib/digital-employees/service.ts`

- [ ] **Step 1: Write the failing access-policy tests**

Cover permission combinations:
- no `target_other_contacts`, no `view_other_contacts`
- `target_other_contacts` only
- `view_other_contacts` only
- both permissions
- `task_create_self` denial

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test src/lib/digital-employees/contact-access-policy.test.ts`
Expected: FAIL because policy module does not exist.

- [ ] **Step 3: Write minimal implementation**

Implement policy checks that:
- decide whether target contacts may be referenced
- decide how much detail may be disclosed
- classify outcomes into allowed / awaiting clarification / blocked inputs

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test src/lib/digital-employees/contact-access-policy.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/digital-employees/contact-access-policy.ts src/lib/digital-employees/contact-access-policy.test.ts src/lib/digital-employees/service.ts
git commit -m "feat: add contact access policy for external runtime"
```

## Task 5: Wire Resolver And Access Policy Into Runtime

**Files:**
- Modify: `src/lib/digital-employees/service.ts`
- Modify: `src/lib/digital-employees/runtime.test.ts`

- [ ] **Step 1: Write the failing runtime tests for resolver-driven branches**

Cover:
- unique target contact creates a task with `targetContactId`
- ambiguous target contact yields `awaiting_clarification` + `truth = 未完成`
- missing permission yields `blocked` + `truth = 未完成`
- incomplete target contact data yields `awaiting_clarification`

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test src/lib/digital-employees/runtime.test.ts`
Expected: FAIL because runtime does not yet call resolver/policy.

- [ ] **Step 3: Write minimal implementation**

Wire the runtime order as:
- context loading
- intent decision
- contact resolution when required
- contact access policy
- draft builder
- executor
- truth renderer
- run recorder

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test src/lib/digital-employees/runtime.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/digital-employees/service.ts src/lib/digital-employees/runtime.test.ts
git commit -m "feat: wire contact resolution into runtime"
```

## Task 6: Add External Auth Layer For `Agent API Key`

**Files:**
- Create: `src/lib/digital-employees/external-auth.ts`
- Create: `src/lib/digital-employees/external-auth.test.ts`

- [ ] **Step 1: Write the failing auth tests**

Cover:
- valid key resolves `agentId`
- revoked key is rejected
- unknown key is rejected
- contact/run lookup cannot cross Agents

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test src/lib/digital-employees/external-auth.test.ts`
Expected: FAIL because auth layer does not exist.

- [ ] **Step 3: Write minimal implementation**

Implement:
- bearer parsing
- prefix/hash lookup
- status checks
- a small auth result object carrying only transport/auth data

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test src/lib/digital-employees/external-auth.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/digital-employees/external-auth.ts src/lib/digital-employees/external-auth.test.ts
git commit -m "feat: add external auth for agent api keys"
```

## Task 7: Implement Contact Resource Endpoints

**Files:**
- Create: `src/app/api/external/contacts/route.ts`
- Create: `src/app/api/external/contacts/route.test.ts`
- Create: `src/app/api/external/contacts/[contactId]/route.ts`

- [ ] **Step 1: Write the failing route tests**

Cover:
- create contact
- list contacts
- get contact
- reject cross-Agent contact access
- reject invalid/missing API key

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test src/app/api/external/contacts/route.test.ts`
Expected: FAIL because routes do not exist.

- [ ] **Step 3: Write minimal implementation**

Implement contact routes that:
- validate API key
- infer current Agent from auth layer
- never accept client-supplied `agentId`

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test src/app/api/external/contacts/route.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/app/api/external/contacts src/app/api/external/contacts/route.test.ts
git commit -m "feat: add external contact resource routes"
```

## Task 8: Implement Sync Message Endpoint

**Files:**
- Create: `src/app/api/external/contacts/[contactId]/messages/route.ts`
- Create: `src/app/api/external/contacts/[contactId]/messages/route.test.ts`
- Modify: `src/lib/digital-employees/service.ts`

- [ ] **Step 1: Write the failing sync message tests**

Cover:
- valid request returns `assistantMessage + run + truth`
- missing contact is rejected
- `run.id` is always returned
- blocked and clarification branches are surfaced correctly

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test src/app/api/external/contacts/[contactId]/messages/route.test.ts`
Expected: FAIL because route does not exist.

- [ ] **Step 3: Write minimal implementation**

Implement:
- contact-first message route
- internal conversation lookup/create
- sync runtime response wrapper
- no external `conversationId`

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test src/app/api/external/contacts/[contactId]/messages/route.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/app/api/external/contacts/[contactId]/messages src/lib/digital-employees/service.ts
git commit -m "feat: add sync external message endpoint"
```

## Task 9: Implement Streaming Message Endpoint

**Files:**
- Create: `src/app/api/external/contacts/[contactId]/messages/stream/route.ts`
- Create: `src/app/api/external/contacts/[contactId]/messages/stream/route.test.ts`

- [ ] **Step 1: Write the failing stream route tests**

Cover:
- `message_delta`
- optional `process`
- `done` carries `assistantMessage + run + truth`
- `error` carries error details and `runId` when available

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test src/app/api/external/contacts/[contactId]/messages/stream/route.test.ts`
Expected: FAIL because route does not exist.

- [ ] **Step 3: Write minimal implementation**

Implement stream route with:
- same auth and contact checks as sync route
- same runtime semantics
- different transport only

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test src/app/api/external/contacts/[contactId]/messages/stream/route.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/app/api/external/contacts/[contactId]/messages/stream
git commit -m "feat: add streaming external message endpoint"
```

## Task 10: Implement Run Summary Lookup

**Files:**
- Create: `src/app/api/external/runs/[runId]/route.ts`
- Create: `src/app/api/external/runs/[runId]/route.test.ts`

- [ ] **Step 1: Write the failing run route tests**

Cover:
- get run summary by `runId`
- reject cross-Agent lookup
- only expose summary-safe fields

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test src/app/api/external/runs/[runId]/route.test.ts`
Expected: FAIL because route does not exist.

- [ ] **Step 3: Write minimal implementation**

Implement a summary-only route returning:
- `id`
- `status`
- `triggerType`
- `intentType`
- `contactId`
- `summary`

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test src/app/api/external/runs/[runId]/route.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/app/api/external/runs/[runId]
git commit -m "feat: add external run summary lookup"
```

## Task 11: Final Verification

**Files:**
- Modify: `docs/superpowers/specs/2026-03-24-agent-os-contact-runtime-and-runtime-api-design.md` (only if implementation findings require spec corrections)
- Modify: `docs/superpowers/specs/2026-03-24-agent-api-key-and-runtime-auth-design.md` (only if implementation findings require spec corrections)
- Modify: `docs/superpowers/specs/2026-03-25-agent-os-contact-resolution-and-contact-access-policy-design.md` (only if implementation findings require spec corrections)

- [ ] **Step 1: Run targeted unit and route suites**

Run:
```bash
bun test src/lib/digital-employees/runtime.test.ts
bun test src/lib/digital-employees/service.test.ts
bun test src/lib/digital-employees/contact-resolver.test.ts
bun test src/lib/digital-employees/contact-access-policy.test.ts
bun test src/lib/digital-employees/external-auth.test.ts
bun test src/app/api/external/contacts/route.test.ts
bun test src/app/api/external/contacts/[contactId]/messages/route.test.ts
bun test src/app/api/external/contacts/[contactId]/messages/stream/route.test.ts
bun test src/app/api/external/runs/[runId]/route.test.ts
```
Expected: PASS

- [ ] **Step 2: Run broader digital employee regression suites**

Run:
```bash
bun test --timeout 10000 src/lib/digital-employees/kernel.test.ts
bun test src/app/api/digital-employees/[id]/chat/route.test.ts
```
Expected: PASS

- [ ] **Step 3: Run lint or broader checks only if touched files require them**

Run: `bun run lint`
Expected: PASS

- [ ] **Step 4: Commit final integration changes**

```bash
git add .
git commit -m "feat: add contact-centric external agent runtime api"
```

## Assumptions And Defaults

- External-message flows are the only supported runtime subject flow; no in-product human collaborator runtime path is included in this plan.
- `Agent API Key` stays in the interface/auth layer and never becomes a runtime subject.
- `currentContact` is the only runtime subject; `targetContact` is a resolver output, not a top-level runtime context field.
- `Conversation` remains an internal thread container and is not exposed as a primary external resource.
- v1 contact permissions stay minimal:
  - `chat_use_self`
  - `memory_use_self`
  - `task_create_self`
  - `target_other_contacts`
  - `view_other_contacts`
- v1 `Task.targetContactId` supports a single contact only; no dynamic audience rules.
- Permission-denied business flows use structured non-success runtime states, not transport/auth errors.
- `awaiting_clarification` is used for resolvable missing-information cases; `blocked` is used for rule-based denials.

## Review Note

The writing-plans skill calls for a plan-review subagent. I did not dispatch one here because this session has not included explicit user approval for sub-agent delegation.
