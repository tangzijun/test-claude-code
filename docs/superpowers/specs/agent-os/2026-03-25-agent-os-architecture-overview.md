# Agent OS Architecture Overview

## Summary

`agent-os` is an independent agent runtime system. It is not a thin chat wrapper and it does not depend on any legacy business model. The system is organized around a stable runtime pipeline, a dedicated application orchestration layer, and an isolated `agent_os_*` physical schema.

The current system state is:

- architecture boundaries are implemented in code
- external API contracts are aligned on `agentId`
- physical schema is aligned on `agent_id`
- managed integrations are agent-scoped
- migration ledger and live verification are part of the operating model

## Goals

`agent-os` is designed to solve four problems:

1. provide a stable runtime kernel for message-driven and task-driven agent execution
2. isolate application orchestration from transport and persistence details
3. keep storage, auth, and integrations independent from legacy models
4. make schema migration and live validation explicit, testable, and repeatable

## Layered Architecture

The system is split into three layers:

### Core

The `core` layer owns the runtime semantics. It does not depend on HTTP, Next.js, or Drizzle. Its job is to define the execution pipeline and the contracts between runtime phases.

The canonical runtime entry is implemented in:

- [run-agent-os-runtime.ts](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-core/runtime/run-agent-os-runtime.ts)

The core runtime pipeline is:

1. `loadContext`
2. `decideIntent`
3. `resolveContacts`
4. `enforcePolicy`
5. `buildDraft`
6. `execute`
7. `renderTruth`
8. `emitOutcome`

This pipeline means the runtime is responsible for more than response generation. It explicitly models context loading, policy enforcement, execution, and truth rendering as first-class phases.

### Application

The `application` layer owns use-case orchestration. It translates external requests into `RuntimeInput`, invokes the core runtime, and coordinates persistence of the resulting run, messages, memories, and audits.

The primary use case is:

- [run-message-interaction.ts](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-application/use-cases/run-message-interaction.ts)

The application layer is the boundary where:

- runtime inputs are assembled
- persistence reads are coordinated
- runtime outputs are normalized for storage and response shaping

### Adapters

The `adapters` layer owns concrete integrations:

- HTTP routes and request/response contracts
- OpenAPI generation
- persistence adapters backed by Drizzle
- API key auth
- managed integrations and tool bindings

Representative files:

- [contracts.ts](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/http/contracts.ts)
- [openapi.ts](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/http/openapi.ts)
- [agent-os-schema.ts](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/persistence/drizzle/agent-os-schema.ts)

## Runtime Flow

At a system level, a message interaction works like this:

1. the caller sends a runtime request through HTTP
2. the application layer loads agent, contact, message, and policy context
3. the core runtime executes the fixed pipeline
4. execution may invoke managed tools or integrations
5. the application layer persists run, message, memory, and audit artifacts
6. the adapter layer returns response payloads or streams

This flow keeps runtime logic centralized while allowing transport and storage details to change independently.

## External API Model

`agent-os` exposes two operational surfaces:

### Runtime Surface

This surface is used for live runtime execution such as contact/message interactions.

Auth model:

- `Bearer <agent_api_key>`

### Management Surface

This surface is used for managing contacts, API keys, and integrations.

Auth model:

- first-party login session
- agent admin authorization

The current API model is defined in:

- [2026-03-25-agent-os-http-api-contract.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-os-http-api-contract.md)

## Storage Model

`agent-os` uses a dedicated physical schema. It does not share core storage with other systems.

The main table groups are:

- identity and access: `agent_os_agents`, `agent_os_admins`, `agent_os_api_keys`
- interaction state: `agent_os_contacts`, `agent_os_conversations`, `agent_os_messages`
- runtime state: `agent_os_tasks`, `agent_os_runs`, `agent_os_run_audits`, `agent_os_memories`
- persona state: `agent_os_personas`
- managed integrations: `agent_os_integrations`, `agent_os_integration_tools`, `agent_os_tool_bindings`

The schema source of truth is:

- [agent-os-schema.ts](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/persistence/drizzle/agent-os-schema.ts)

## Key Design Decisions

### Agent-Owned Records Use `agent_id`

All agent-owned records are modeled with `agentId` logically and `agent_id` physically. This now applies across API contracts, persistence adapters, and the physical schema.

### Truth State Uses Machine-Readable Codes

Runtime truth state defaults are machine-readable. The current default is `understood`, not a localized display string.

### Managed Integrations Are Agent-Scoped

Managed integrations and tool bindings are attached directly to agents. Integration tools are described independently and linked through tool bindings.

### Verification Is Part of the Design

Schema validation is not treated as an afterthought. The operating model includes:

- migration ledger validation
- required table checks
- required foreign key checks
- required column default checks

The validation script is:

- [verify-agent-os-migration.ts](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/scripts/verify-agent-os-migration.ts)

## Operational State

At the end of the current work, `agent-os` has reached a consistent state across:

- code contracts
- OpenAPI
- persistence schema
- migration files
- migration ledger
- live database verification

This means the system is no longer only a design in docs. It is an implemented architecture with an explicit migration and validation story.
