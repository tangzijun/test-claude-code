# Agent OS Tool Marketplace And Managed MCP Integration Design

> Status: Supplemental / Partially Superseded
> Latest managed integration boundary:
> - [2026-03-25-agent-scoped-managed-mcp-integration-design.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-scoped-managed-mcp-integration-design.md)

## Goal

Design a tool architecture for `Agent OS / Digital Employee` that:

- supports managed wrapper integrations first, with direct standard MCP interoperability deferred
- preserves an internal Agent OS governance model for installation, binding, policy, and execution records
- supports future marketplace-style tool distribution
- supports guided installation flows for org admins where possible

This design is not only about adding more tools. It defines how external integrations, internal tools, and governance operations coexist in one system without collapsing into an unstructured plugin model.

## Design Principles

### 1. `skill` is not `tool`

- `skill` is a capability package, policy layer, and prompt/context mechanism
- `tool` is a runtime-callable interface
- `memory` is persisted state
- `model` is the reasoning engine

The tool system should not mix prompt-layer capabilities and executable actions into one registry contract.

### 2. Third-party tools should be managed-wrapper-first in the current phase

- platform-native tools should continue to execute locally
- third-party enterprise integrations should first enter Agent OS through managed wrappers
- direct standard MCP support remains a later ecosystem phase
- Agent OS should not force all internal operations through MCP

This preserves a strong guided-governance experience now without closing the door on later MCP ecosystem expansion.

### 3. Agent OS owns governance

Raw MCP providers must not own:

- marketplace visibility
- org installation state in Agent OS
- employee-level tool eligibility
- execution policy
- run/audit/failure persistence

Those responsibilities remain inside Agent OS.

### 4. Guided installation is a first-class requirement

For important enterprise integrations such as DingTalk, Feishu, and WeCom, installation should support:

- admin-initiated guided setup
- setup schema discovery
- setup status inspection
- validation and health checks

Standard MCP compatibility alone is not enough to deliver this experience.

## Tool Taxonomy

Two orthogonal dimensions matter.

### Business vs governance tools

#### Business tools

These are tools a digital employee uses to accomplish domain work.

Examples:

- `dingtalk.message.send`
- `dingtalk.report.fetch`
- `crm.contact.lookup`
- `email.send`

#### Governance tools

These are tools used to configure and manage the tool system itself.

Examples:

- `integration.install`
- `integration.configure`
- `integration.health_check`
- `employee_tool_binding.enable`
- `employee_tool_binding.disable`

Governance tools should normally be:

- `kind: governance`
- `triggerPolicy: admin_only`
- `executionMode: draft_then_execute`

### Execution provider categories

#### Platform tools

Implemented directly inside Agent OS.

Examples:

- `task.create`
- `task.update`
- `persona.update`
- `memory.invalidate`

#### Managed MCP tools

MCP-exposed tools that are wrapped by an integration-management layer providing setup metadata, validation, status, and guided installation support.

## Marketplace Model

The marketplace should expose managed integrations in the current phase.

### Managed Integration

This is a governance-enhanced integration, typically backed by a wrapper around a raw MCP provider.

Characteristics:

- guided installation
- setup schema and setup status
- validation and health checks
- better fit for org-admin workflows

### Suggested marketplace card model

```ts
type IntegrationMarketplaceCard = {
  integrationKey: string;
  displayName: string;
  description: string;

  integrationMode: "managed";
  providerKind: "mcp" | "platform";

  installExperience: "manual" | "guided";
  status: "active" | "coming_soon" | "disabled";

  categories: string[];
  toolsSummary: string[];
  isOfficial: boolean;
};
```

Direct MCP can be added later as an additional integration mode, but it is explicitly out of scope for the current phase.

## Core Entities

### `MarketplaceIntegration`

Represents an integration offered in the marketplace.

```ts
type MarketplaceIntegration = {
  integrationKey: string;
  displayName: string;
  description: string;
  icon?: string | null;

  providerKind: "mcp" | "platform";
  integrationMode: "managed";
  status: "active" | "coming_soon" | "disabled";

  categories: string[];
  isOfficial: boolean;
};
```

### `MarketplaceTool`

Represents a tool exposed under one integration.

```ts
type MarketplaceTool = {
  toolKey: string;
  integrationKey: string;

  displayName: string;
  purpose: string;

  kind: "read" | "write" | "deliver" | "governance";
  sideEffectLevel: "none" | "internal" | "external";
  riskLevel: "low" | "medium" | "high";

  executionMode: "direct" | "draft_then_execute" | "approval_required";
  supportsImmediateExecution: boolean;
  status: "active" | "disabled";
};
```

### `IntegrationInstallation`

Represents an org-level installation of an integration.

```ts
type IntegrationInstallation = {
  id: string;
  orgId: string;
  integrationKey: string;

  status: "active" | "disabled" | "error";

  authMode: "oauth" | "app" | "webhook" | "service_account";
  config: Record<string, unknown>;
  capabilityScope: string[];

  healthState: "ok" | "reauth_required" | "error";
  lastError?: string | null;

  installedBy: string;
  installedAt: Date;
  updatedAt: Date;
};
```

This is where third-party auth/config belongs. It must not be pushed into employee tool bindings.

### `DigitalEmployeeToolBinding`

Represents which tools a digital employee can use.

```ts
type DigitalEmployeeToolBinding = {
  id: string;
  employeeId: string;
  orgId: string;

  installationId: string;
  toolKey: string;

  status: "enabled" | "disabled";

  executionPolicy: "draft_only" | "allow_execute";
  triggerPolicy: "admin_only" | "runtime_allowed";

  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
};
```

### First-version persistence guidance

For v1:

- `MarketplaceIntegration` and `MarketplaceTool` may remain code-seeded
- `IntegrationInstallation` should be persisted
- `DigitalEmployeeToolBinding` should be persisted
- org/team default tool sets should not be built yet

## Runtime Execution Flow

Eligibility should always be resolved inside Agent OS before any provider call happens.

### Execution pipeline

1. intent/draft generation
2. tool resolution
3. installation resolution
4. employee binding resolution
5. governance/policy gate
6. executor dispatch
7. result normalization
8. run/audit/memory persistence

### Step detail

#### 1. Intent / draft

The model decides:

- which tool is being requested
- whether the action is read/write/deliver/governance
- whether a draft is required

No provider execution should happen here.

#### 2. Tool resolution

Agent OS resolves:

- `toolKey`
- `integrationKey`
- provider kind
- execution mode
- risk level

Unknown tools should be blocked before dispatch.

#### 3. Installation resolution

For external tools, Agent OS checks:

- does the org have an installation?
- is it active?
- is health acceptable?
- does installation scope allow this tool?

#### 4. Employee binding resolution

Agent OS checks:

- whether the employee has the tool enabled
- execution policy
- trigger policy

#### 5. Governance gate

Agent OS decides whether the current action is:

- allowed
- draft only
- approval required
- forbidden

#### 6. Executor dispatch

Dispatch based on provider type:

- platform executor
- adapter executor
- MCP executor

#### 7. Result normalization

Provider-specific results should be normalized to an internal result contract.

```ts
type ToolExecutionResult = {
  status: "completed" | "failed" | "blocked";
  summary: string;
  payload: Record<string, unknown> | null;
  errorCode?: string | null;
  errorMessage?: string | null;
};
```

#### 8. Run/audit/memory persistence

Agent OS records:

- run
- tool invocation audit
- truth state
- failure persistence
- optional memory write

This must remain inside Agent OS.

## MCP Layering

### Recommended three-layer model

#### 1. Raw MCP Provider

This is the original MCP service behind a managed wrapper.

Responsibilities:

- standard MCP execution
- provider-side OAuth/token usage
- platform-specific API calls

Non-responsibilities:

- Agent OS installation state
- employee bindings
- Agent OS audit/run recording

#### 2. Managed MCP Wrapper

This is an optional wrapper around the raw MCP provider.

Responsibilities:

- expose installation-management interfaces
- expose setup status and setup schema
- validate config/auth state
- list tools in a governance-friendly way
- optionally proxy tool invocation

#### 3. Agent OS Governance Layer

Responsibilities:

- marketplace
- installation registry
- employee tool bindings
- policy checks
- guided installation
- run/audit/failure persistence

### Responsibility boundary

The key architectural statement is:

> In the current phase, third-party tools enter Agent OS through managed wrappers, while installation state, employee eligibility, execution policy, and execution records remain governed by Agent OS.

## Guided Installation Model

Guided installation should be supported for org admins.

### Desired user flow

1. org admin expresses intent in chat
2. Agent identifies the needed integration
3. Agent inspects installation state
4. Agent explains missing config/auth steps
5. admin supplies config or follows auth flow
6. Agent validates setup
7. Agent persists installation state
8. Agent proposes employee tool bindings
9. admin confirms bindings

### Important nuance

Agent-assisted installation should be treated as orchestration, not magical completion of every external auth step.

For OAuth- or callback-heavy integrations, the admin may still need to:

- click an authorization link
- complete an external approval step
- supply a token or webhook config

Agent OS should guide and validate these steps rather than pretending to bypass them.

## Managed MCP Governance Interface

To support guided installation, a managed MCP integration should expose governance-oriented interfaces in addition to a tool catalog. In the current phase, wrapper business tool execution may remain deferred while Agent OS validates the governance loop.

### Minimum governance interface set

- `integration.describe`
- `integration.get_setup_schema`
- `integration.get_setup_status`
- `integration.validate_setup`
- `integration.list_tools`

### Example interface responsibilities

#### `integration.describe`

Returns:

- integration identity
- description
- auth mode
- supported tools

#### `integration.get_setup_schema`

Returns:

- required config fields
- field types
- required/optional
- secret markers

#### `integration.get_setup_status`

Returns:

- installation state
- health state
- missing fields
- missing scopes
- next recommended action

#### `integration.validate_setup`

Returns:

- whether config/auth is valid
- granted scopes
- current health state
- validation errors if any

#### `integration.list_tools`

Returns:

- currently available tool catalog for this integration

### Snapshot model

Agent OS should store installation-state snapshots locally, such as:

- installation state
- health state
- granted scopes
- last checked time
- last error

But these should be treated as cached operational state, not the sole source of truth. Managed integration status should be refreshable from the wrapper.

## Phase Boundary

For the current implementation phase:

- Agent OS only supports `Managed Integration`
- every third-party integration is expected to provide wrapper-level setup metadata and guided governance hooks
- direct standard MCP installation is explicitly deferred until the managed installation flow is stable

Direct MCP remains a valid future expansion path, but it is not part of the current product or implementation promise.

## Business Tools And Governance Tools In One System

Agent OS should support both business and governance tools in the same overall tool architecture.

### Why both are required

Business tools enable work:

- send messages
- fetch reports
- read CRM records

Governance tools enable administration through the same conversational interface:

- install integrations
- configure them
- bind tools to employees
- disable unhealthy integrations

### Recommended behavioral distinction

Governance tools should generally be:

- visible only in admin contexts
- admin-triggered
- draft-first
- high-observability

This allows org admins to use Agent as an installation and governance assistant without conflating “send a message” with “install DingTalk into the org”.

## First-Version Scope

The first version should remain deliberately narrow.

### In scope

- unified tool catalog model in code
- persisted `IntegrationInstallation`
- persisted `DigitalEmployeeToolBinding`
- employee-level tool enablement
- standard MCP compatibility for external integrations
- managed-wrapper capability for guided installation on selected integrations

### Explicitly out of scope

- org/team default tool sets
- private org-level marketplace entries
- full marketplace self-service publishing
- complete secret-manager design
- automatic completion of all third-party auth flows
- forcing all platform tools through MCP

## Deferred Work

The following should be deferred until after the core model is stable:

- org/team default tool sets
- private tool catalogs
- richer installation health/recovery states
- secret vault integration
- versioned marketplace publishing model
- richer installation analytics
- standardized managed-wrapper publication rules for third parties

## Recommended Next Implementation Slice

The next high-value implementation slice should not be a full marketplace UI.

It should be:

1. persistable installation model
2. persistable employee tool bindings
3. MCP-aware installation/binding policy gate in Agent OS
4. one managed integration path, likely `dingtalk`

This would validate the architecture before scaling it into a broader marketplace product.

## Implementation Status Note

As of `2026-03-21`, the first foundation slice has started landing:

- persisted schema for `IntegrationInstallation`
- persisted schema for `DigitalEmployeeToolBinding`
- code-seeded marketplace metadata for a managed `dingtalk` integration
- code-seeded DingTalk tool catalog entries
- a reusable installation/binding policy gate
- executor-level governance short-circuit support for external tools
- a managed DingTalk integration skeleton exposing setup metadata

Still intentionally deferred:

- real DingTalk OAuth
- real DingTalk MCP transport integration
- installation management UI
- employee tool binding UI
