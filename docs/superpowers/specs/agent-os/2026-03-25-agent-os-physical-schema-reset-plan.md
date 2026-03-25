# Agent OS Physical Schema Reset Plan

## Goal

Reset the physical persistence strategy for the new `agent-os` stack.

The new rule is:

- the new `agent-os` system must use brand new physical tables
- all new physical table names must use the `agent_os_*` prefix
- the new system must stop extending or depending on legacy `digital_employee_*` tables
- the new system must also avoid short `agents*` names because older generations of agent tables already exist in the database

This plan replaces the previous transitional assumption that new `agent-os` code could continue reusing old physical tables.

## Why This Reset Is Necessary

The current database state already shows the core problem with the transitional strategy:

- logical ownership moved to `agent-os`
- physical ownership stayed on mixed legacy tables
- migration ledger and live schema drifted apart

This creates three long-term risks:

1. schema drift becomes harder to reason about
2. old and new systems remain coupled through storage
3. migrations become unsafe because partial historical execution is hard to trust

Creating a fully isolated `agent_os_*` physical schema removes those risks.

## New Physical Naming Rule

All new Agent OS physical tables must use the `agent_os_*` prefix.

This avoids collisions with:

- `digital_employee_*`
- old `agents`
- old `agent_runs`
- old `agent_messages`
- other prior generations of agent-related tables

## Proposed Physical Table Set

The new physical table set should be:

- `agent_os_agents`
- `agent_os_contacts`
- `agent_os_conversations`
- `agent_os_personas`
- `agent_os_admins`
- `agent_os_tasks`
- `agent_os_runs`
- `agent_os_run_audits`
- `agent_os_memories`
- `agent_os_messages`
- `agent_os_service_bindings`
- `agent_os_tool_bindings`
- `agent_os_api_keys`

## Conceptual Mapping From Current Tables

The current logical mappings are:

- `digital_employees` -> `agent_os_agents`
- `digital_employee_contacts` -> `agent_os_contacts`
- `digital_employee_conversations` -> `agent_os_conversations`
- `digital_employee_personas` -> `agent_os_personas`
- `digital_employee_admins` -> `agent_os_admins`
- `digital_employee_tasks` -> `agent_os_tasks`
- `digital_employee_runs` -> `agent_os_runs`
- `digital_employee_run_audits` -> `agent_os_run_audits`
- `digital_employee_memories` -> `agent_os_memories`
- `digital_employee_chat_messages` -> `agent_os_messages`
- `digital_employee_service_bindings` -> `agent_os_service_bindings`
- `digital_employee_tool_bindings` -> `agent_os_tool_bindings`
- `agent_api_keys` -> `agent_os_api_keys`

This is a conceptual mapping only. It does not require data migration in the first phase.

## Recommended Data Strategy

### Phase 1

Do not migrate old data.

Instead:

- create brand new `agent_os_*` tables
- make the new `agent-os` adapters read and write only the new tables
- keep legacy systems on legacy tables

This is the safest cut line.

### Why no data migration first

Because the priority is to stabilize the new architecture and storage boundary first.

If old data migration is introduced immediately, the work expands into:

- historical data mapping
- legacy data quality reconciliation
- dual-write or cutover logic
- rollback complexity

That is a separate project and should not block the physical schema reset.

## Required Code Changes

## 1. Replace the physical schema source

`agent-os-schema.ts` must stop defining old physical table names and switch to the new `agent_os_*` names.

Target file:

- `src/lib/agent-os-adapters/persistence/drizzle/agent-os-schema.ts`

After the reset, this file should become the authoritative source for the new physical Agent OS tables.

## 2. Update persistence adapters

All Drizzle persistence adapters must be updated to use the new `agent_os_*` tables:

- runtime context adapter
- contact directory adapter
- contact management adapter
- task command adapter
- run record adapter
- memory command adapter
- message record adapter
- message query adapter
- API key adapter

## 3. Remove new Agent OS dependence on legacy tables

New `agent-os` code should no longer depend on:

- `digital_employee_*`
- old `agents*`

This includes:

- auth adapters
- route runtime composition
- management routes
- query adapters

## 4. Revisit compatibility re-exports

The current compatibility behavior in:

- `src/lib/db/schema.ts`

should be revisited after the new physical schema is in place.

Recommended direction:

- keep old legacy schema definitions for legacy code
- expose new `agent_os_*` definitions through the Agent OS persistence boundary
- avoid mixing both as if they were one system

## Migration Strategy

## Step 1

Add a new migration set that creates the `agent_os_*` tables from scratch.

This should be treated as a new storage lineage, not an extension of the broken transitional sequence.

## Step 2

Do not attempt to repair the previous transitional `digital_employee_*` migration drift first.

That drift becomes much less important once the new system stops depending on those tables.

## Step 3

Switch Agent OS persistence adapters to the new tables.

## Step 4

Validate the new runtime and management routes against the new schema.

## Step 5

Only after the new storage boundary is stable, decide whether historical data migration is needed.

## Open Questions

### 1. Should `agent_os_agents` reference the current org/team/user model directly?

Likely yes, but the exact foreign key design should be reviewed during implementation.

### 2. Should new tables be created beside old legacy tables without any backfill?

Recommended answer: yes.

### 3. Should `agent_os_api_keys` replace `agent_api_keys` immediately?

Recommended answer: yes.

Even though `agent_api_keys` is already a better name than the legacy tables, it should still be renamed to preserve full `agent_os_*` consistency.

## Recommended Implementation Order

1. write the new `agent_os_*` schema design in code
2. create fresh migrations for `agent_os_*`
3. switch persistence adapters
4. fix route-level live validation
5. run build and live validation
6. only then consider old-data migration

## Summary

The new decision is:

- Agent OS gets a fully isolated physical schema
- all physical table names use `agent_os_*`
- no further development should rely on legacy `digital_employee_*` or old `agents*` tables
- historical data migration is deferred until the new storage lineage is stable
