# Agent OS Technical Design Review

## Scope

This document summarizes the current technical design of `agent-os` for engineering review. It focuses on runtime boundaries, transport and persistence design, schema constraints, managed integrations, and migration/verification strategy.

## System Architecture

`agent-os` is split into three technical layers:

- `core`
- `application`
- `adapters`

This is a strict separation of concerns, not a naming convention.

### Core Responsibilities

The core layer defines the runtime contract and phase order. It owns the execution pipeline but does not own transport or storage.

Primary implementation:

- [run-agent-os-runtime.ts](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-core/runtime/run-agent-os-runtime.ts)

Key property:

- runtime behavior is centralized behind one canonical orchestration path

### Application Responsibilities

The application layer converts use-case input into core runtime input, then translates runtime output into persistence and response artifacts.

Primary implementation:

- [run-message-interaction.ts](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-application/use-cases/run-message-interaction.ts)

Key property:

- use-case orchestration stays outside of the core runtime and outside of HTTP handlers

### Adapter Responsibilities

The adapter layer handles integration details:

- HTTP request validation and response contracts
- OpenAPI emission
- Drizzle-backed persistence
- API key auth
- managed integration persistence and lookup

Representative implementations:

- [contracts.ts](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/http/contracts.ts)
- [openapi.ts](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/http/openapi.ts)
- [agent-os-schema.ts](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/persistence/drizzle/agent-os-schema.ts)

## Runtime Sequence

The runtime pipeline is:

1. `loadContext`
2. `decideIntent`
3. `resolveContacts`
4. `enforcePolicy`
5. `buildDraft`
6. `execute`
7. `renderTruth`
8. `emitOutcome`

### Design Implications

- context loading is explicit, not hidden inside execution
- contact resolution is a distinct phase, which keeps contact access policy auditable
- policy enforcement happens before execution rather than after side effects
- truth rendering is separated from raw execution output so user-visible state remains normalized

## API and Auth Design

The HTTP model is split into runtime and management surfaces.

### Runtime Auth

- bearer auth with agent API keys

### Management Auth

- first-party login session
- agent admin authorization

The contract source is:

- [2026-03-25-agent-os-http-api-contract.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-os-http-api-contract.md)

### Contract Rules

- external records use `agentId`
- agent-owned resources are consistently scoped by agent
- runtime and management payloads avoid leaking old terminology

## Persistence Design

The physical schema is isolated under `agent_os_*`.

### Core Tables

- `agent_os_agents`
- `agent_os_admins`
- `agent_os_api_keys`
- `agent_os_personas`

### Interaction Tables

- `agent_os_contacts`
- `agent_os_conversations`
- `agent_os_messages`

### Runtime Tables

- `agent_os_tasks`
- `agent_os_runs`
- `agent_os_run_audits`
- `agent_os_memories`

### Managed Integration Tables

- `agent_os_integrations`
- `agent_os_integration_tools`
- `agent_os_tool_bindings`

## Schema Constraints

### Agent Ownership

Agent-owned records use:

- logical key: `agentId`
- physical column: `agent_id`

This applies across interaction, runtime, and integration tables.

### Truth State

`agent_os_runs.truth_state` uses machine-readable values. The current default is:

- `understood`

### Managed Integration Foreign Keys

Managed MCP relations use explicit foreign keys, including short-name constraints that fit MySQL's identifier limits:

- `aos_int_tools_integration_fk`
- `aos_tool_bindings_integration_fk`
- `aos_tool_bindings_tool_fk`

This change is important because the earlier auto-generated long names exceeded MySQL's 64-character identifier limit and could not be applied reliably on a real database.

## Managed Integrations Model

The managed integration model is agent-scoped:

1. an agent owns an integration installation
2. an integration exposes integration tools
3. the agent enables or disables execution through tool bindings

This separates three concerns cleanly:

- installation lifecycle
- discovered tool inventory
- execution policy and trigger policy

## Migration Strategy

`agent-os` uses a dedicated migration config and ledger:

- [drizzle.agent-os.config.ts](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/drizzle.agent-os.config.ts)
- [/Users/tangzijun/CODE/_AI/enterprise-skills-platform/drizzle/agent-os-migrations](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/drizzle/agent-os-migrations)

### Current Migration Story

The current migration set includes:

- baseline schema bootstrap
- managed MCP integration bootstrap
- reconciliation migration for live drift

The reconciliation path exists because the live database had an older partially applied schema state. The reconciliation migration brings mixed live state into alignment with the current source-of-truth schema.

## Verification Strategy

Live validation is handled by:

- [verify-agent-os-migration.ts](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/scripts/verify-agent-os-migration.ts)

The script verifies:

- required `agent_os_*` tables
- required foreign keys
- required column defaults
- migration ledger presence and row count

There is also an explicit ledger reconciliation script for managed MCP migration backfill:

- [reconcile-agent-os-migration-ledger.ts](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/scripts/reconcile-agent-os-migration-ledger.ts)

## Review Conclusions

### What Is Strong

- runtime boundaries are clear
- transport, orchestration, and storage are separated coherently
- `agent-os` has an isolated schema and does not depend on unrelated models
- managed integrations are modeled explicitly rather than hidden behind ad hoc JSON state
- migration verification is part of the design, not left to manual inspection

### What Required Technical Correction

- external and internal naming had to be normalized from `employeeId` to `agentId`
- physical columns had to be normalized from `employee_id` to `agent_id`
- `truth_state` needed to move to machine-readable defaults
- managed integration FK names had to be shortened to satisfy MySQL limits
- live schema drift required an explicit reconciliation path

### Current Technical Position

`agent-os` is now in a consistent state across:

- implementation
- API contracts
- OpenAPI
- Drizzle schema
- migration files
- migration ledger
- live database verification

That makes the current design not only reviewable on paper, but defensible in a running environment.
