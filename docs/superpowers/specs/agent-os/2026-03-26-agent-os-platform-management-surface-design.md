# Agent OS Platform Management Surface Design

## Goal

Define a platform-facing management surface for `agent-os` that stays fully decoupled from the UI while also avoiding contamination of the Agent OS domain boundary.

This design covers:

- why a platform surface is needed
- the recommended layering between UI and Agent OS
- the distinction between platform application logic and HTTP/BFF transport
- the use-case surface for the first management console
- the read-model boundary for management pages
- the connection rules between the platform layer and Agent OS

This design does not cover:

- implementation sequencing
- detailed HTTP schema definitions
- runtime chat UI
- platform-wide non-Agent-OS administration

## Problem

The new Agent OS management console needs a stable product-facing interface layer.

If the UI directly consumes Agent OS adapters, persistence shapes, or low-level contracts, the following problems appear quickly:

- page semantics start leaking into Agent OS
- UI becomes tightly coupled to internal storage and adapter structure
- read-model shaping gets scattered across routes and components
- permissions and platform-specific policies get mixed into Agent OS

At the same time, pushing page-level concepts into Agent OS would violate the current `core / application / adapters` boundary and weaken the architecture that has already been established.

The platform therefore needs an intermediate management surface that sits outside Agent OS but is still more stable than page-specific BFF glue.

## Design Position

The recommended structure is not a single BFF-only layer.

The recommended structure is:

1. `Platform Management Application`
2. `Platform Management HTTP Surface`

Together they form the broader:

- `Agent OS Platform Management Surface`

## Layering

```mermaid
flowchart LR
  UI["Management UI"] --> HTTP["Platform Management HTTP Surface"]
  HTTP --> APP["Platform Management Application"]
  APP --> AOS["Agent OS Management Capabilities"]
  AOS --> DB["agent_os_* via Agent OS adapters"]
```

## Responsibilities By Layer

## 1. Management UI

The UI owns:

- page composition
- component state
- interaction flow
- local view-state mapping

The UI must not:

- assemble Agent OS domain data directly from multiple sources
- understand Agent OS persistence structure
- encode platform permission logic

## 2. Platform Management HTTP Surface

This is the thin transport layer.

It owns:

- request parsing
- session extraction
- auth handoff
- HTTP status codes
- pagination and query-param parsing
- response serialization

It should not own:

- core business orchestration
- multi-source management aggregation logic
- page-level permission policy
- direct persistence access to `agent_os_*`

This layer may be described as BFF-like, but it must remain thin.

## 3. Platform Management Application

This is the core of the platform management surface.

It owns:

- platform-facing management use cases
- management read-model assembly
- platform-specific authorization decisions
- workspace-level aggregation
- shaping Agent OS capabilities into stable product interfaces

It should not own:

- Agent OS runtime semantics
- low-level persistence access
- UI component concerns
- route formatting concerns

This layer exists to answer:

- what can this actor manage?
- what does this management page need to know?
- what action is allowed from this product surface?

## 4. Agent OS Management Capabilities

Agent OS remains responsible for:

- domain runtime semantics
- domain persistence and adapters
- true object relationships
- management-oriented base queries and actions

Agent OS should expose stable management capabilities that the platform layer can consume, but Agent OS should not be reshaped around UI tabs or page widgets.

## Why Not Pure BFF

A pure BFF approach usually evolves into:

- routes doing orchestration
- routes doing authorization
- routes doing multi-query aggregation
- routes directly depending on schema and adapter details

That creates the exact coupling the platform surface is supposed to prevent.

The platform should therefore treat BFF as a thin transport adapter on top of a more stable application layer.

## Why Not Push This Into Agent OS

The platform surface should not be merged into Agent OS because the following concerns are not Agent OS domain concerns:

- workspace shell composition
- page-level read-model aggregation
- management UI navigation semantics
- platform-specific access policy composition
- page-driven response shaping

These belong to the platform product boundary, not the Agent OS runtime boundary.

## First-Version Management Use Cases

The first version should align to the management console structure already defined for Agent administrators.

Recommended platform application use cases:

- `listManageableAgents`
- `getAgentWorkspaceShell`
- `listAgentContacts`
- `getAgentContactDetails`
- `listAgentTasks`
- `getAgentTaskDetails`
- `listAgentRuns`
- `getAgentRunDetails`
- `listAgentIntegrations`
- `getAgentIntegrationDetails`
- `listAgentApiKeys`
- `createAgentApiKey`
- `revokeAgentApiKey`
- `getAgentSettings`
- `updateAgentSettings`

These use cases are platform-facing and should be named by management intent rather than route structure.

## Workspace Shell Use Case

`getAgentWorkspaceShell` is especially important.

It should provide the common data needed to enter an Agent workspace, such as:

- Agent identity summary
- status
- allowed actions
- available navigation sections

This is not an Agent OS core object. It is a platform management object and belongs in the platform application layer.

## Read Model Strategy

The platform application layer should not return:

- raw database records
- low-level Agent OS persistence shapes
- UI component prop objects

It should return stable management read models.

## Three Layers Of Representation

### 1. Agent OS Domain Model

These are Agent OS internal or domain-aligned objects.

They are not the direct return type for the management UI.

### 2. Management Read Model

This is the return boundary of the platform application layer.

It should be:

- business meaningful
- page-stable
- independent of UI widget structure
- independent of raw schema details

### 3. UI View Model

This is what the frontend may derive locally for specific components.

The UI can transform management read models into view-specific shapes, but the platform layer should stop at management read models.

## Example Read Models

## Agent Index Read Model

The Agent list should return an item shape like:

- `id`
- `name`
- `summary`
- `status`
- `contactCount`
- `taskCount`
- `lastActivityAt`

This is neither a raw Agent OS record nor a card-component prop contract. It is a stable management list model.

## Agent Workspace Shell Read Model

The workspace shell should return:

- `agent`
  - `id`
  - `name`
  - `summary`
  - `status`
- `navigation`
  - visible sections
- `capabilities`
  - allowed management actions

This captures the product shell semantics without pushing tabs or page widgets into Agent OS.

## Contacts Read Model

The Contacts page can return:

- `items`
- `selected`
- `filters`
- `pageInfo`

The selected contact detail can include:

- profile summary
- recent interaction summary
- contact memories
- related tasks
- recent runs

This is acceptable because it is still a page-level business aggregate, not a UI-only structure.

## Runs Read Model

The Runs page can return:

- `items`
- `selected`
- `filters`
- `pageInfo`

The selected run detail can be structured into:

- `outcome`
- `execution`
- `memory`
- `audit`

This lets the platform stabilize management-facing run inspection without leaking full internal runtime contracts to the UI.

## Connection Rules To Agent OS

The platform application layer should prefer consuming Agent OS through:

1. Agent OS application use cases
2. Agent OS management-oriented facades or query capabilities
3. Agent OS management actions

It should avoid:

- direct Drizzle access to `agent_os_*`
- duplicating Agent OS persistence joins
- rebuilding Agent OS domain logic outside Agent OS

## Recommended Principle

If a question is about:

- what actually happened in Agent OS
- how an Agent OS object behaves
- how runtime state is persisted or interpreted

then the source of truth should stay inside Agent OS.

If a question is about:

- how the management product should organize information
- what the current operator can do
- how a page-level workspace should be assembled

then that belongs in the platform application layer.

## Need For Agent OS Management Facades

If Agent OS does not yet expose stable management query capabilities for the platform layer, the preferred solution is to add thin management facades inside Agent OS rather than letting the platform layer fall straight to the database.

Examples of acceptable Agent OS management capability surfaces:

- `listAgentContacts`
- `getAgentContact`
- `listAgentTasks`
- `getAgentTask`
- `listAgentRuns`
- `getAgentRun`
- `listAgentIntegrations`
- `getAgentIntegration`
- `listAgentApiKeys`

These are still Agent OS-owned because they answer Agent OS truth questions.

The platform layer can then compose them into richer workspace-level management models.

## Candidate HTTP Surface

The HTTP layer can remain page-friendly while still staying thin.

Example route family:

- `GET /api/agent-console/agents`
- `GET /api/agent-console/agents/:agentId/workspace`
- `GET /api/agent-console/agents/:agentId/contacts`
- `GET /api/agent-console/agents/:agentId/contacts/:contactId`
- `GET /api/agent-console/agents/:agentId/tasks`
- `GET /api/agent-console/agents/:agentId/tasks/:taskId`
- `GET /api/agent-console/agents/:agentId/runs`
- `GET /api/agent-console/agents/:agentId/runs/:runId`
- `GET /api/agent-console/agents/:agentId/integrations`
- `GET /api/agent-console/agents/:agentId/integrations/:integrationId`
- `GET /api/agent-console/agents/:agentId/api-keys`
- `POST /api/agent-console/agents/:agentId/api-keys`
- `DELETE /api/agent-console/agents/:agentId/api-keys/:keyId`
- `GET /api/agent-console/agents/:agentId/settings`
- `PATCH /api/agent-console/agents/:agentId/settings`

These routes should delegate immediately into platform application use cases.

## Naming Recommendation

Recommended conceptual name:

- `Agent OS Platform Management Surface`

Recommended internal split:

- `Platform Management Application`
- `Platform Management HTTP Surface`

Potential repository structure:

- `src/lib/agent-management-application/`
- `src/app/api/agent-console/`

This keeps the platform layer visibly outside Agent OS while still giving it a precise home.

## Out Of Scope For This Phase

This design is specifically for the management console surface.

It does not yet define:

- a platform runtime surface for embedded product experiences
- external app embedding contracts
- non-management workflow automation

Those may come later, but they should not be required to justify the management surface.

## Final Position

The platform should introduce a dedicated management surface for Agent OS with two layers:

1. a stable platform application layer for management use cases and read models
2. a thin HTTP/BFF layer for transport

This gives the system four important properties:

- UI stays decoupled from Agent OS internals
- Agent OS stays free of page-specific product semantics
- page aggregation logic has a stable product-layer home
- the management console can evolve without turning routes or UI into the integration boundary
