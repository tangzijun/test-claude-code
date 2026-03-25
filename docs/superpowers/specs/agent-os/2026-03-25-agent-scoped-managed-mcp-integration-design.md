# Agent-Scoped Managed MCP Integration Design

## Goal

Define the next-stage integration model for Agent OS where:

- `user` remains the shared authentication and management principal
- platform-level shared installation state is removed from Agent OS
- managed wrappers remain the installation and status exposure layer for MCP-backed integrations
- installation ownership, tool catalog snapshots, and tool governance move to the Agent scope

This design replaces the earlier org-scoped managed integration assumption for Agent OS.

## Problem

The earlier managed MCP design assumed:

- organization-scoped installation state
- employee-level tool bindings layered on top of shared org installations
- reuse of platform-level `integration_installations`

That model is no longer the desired boundary.

The new target is:

- Agent installs integrations directly
- Agent owns tool capability selection directly
- wrapper remains useful, but platform shared installation state is no longer part of the Agent OS truth model

## Core Position

The wrapper should remain.

Its responsibility is not to replace MCP execution, but to expose the minimum governance surface needed so Agent OS can guide installation through dialogue:

- describe the integration
- expose setup schema
- expose setup status
- validate setup
- expose tool catalog

The installation subject changes from `org` to `agent`.

## Layering

### 1. Raw MCP Provider

Responsibilities:

- standard MCP execution
- provider-side auth/token usage
- provider-specific API behavior

Non-responsibilities:

- Agent OS installation truth
- Agent tool enablement
- Agent run/audit persistence

### 2. Managed Wrapper

Responsibilities:

- setup/config schema exposure
- setup status exposure
- config/auth validation
- governance-friendly tool catalog exposure
- optional proxy execution

The wrapper remains the install/status surface that makes chat-guided setup possible.

### 3. Agent OS Governance Layer

Responsibilities:

- agent-scoped installation registry
- tool catalog snapshots
- tool enablement and policy
- run/audit/memory persistence
- install/recheck orchestration

## New Ownership Model

### Shared platform layer that remains

- `user`

### Shared platform layer removed from Agent OS truth

- `orgs`
- shared org-scoped integration installation state
- shared `integration_installations` as the Agent OS installation source of truth

### Agent-scoped ownership introduced

- Agent owns installation instances
- Agent owns tool catalog snapshots
- Agent owns tool enablement and execution policy

## Core Tables

### `agent_os_integrations`

Represents one managed integration installation instance owned by one Agent.

Recommended minimum fields:

- `id`
- `agent_id`
- `integration_key`
- `provider_kind`
- `install_mode`
- `config`
- `credential_state`
- `status`
- `installation_state`
- `health_state`
- `last_error`
- `last_checked_at`
- `auth_state_token`
- `auth_started_at`
- `authorized_at`
- `installed_by`
- `created_at`
- `updated_at`

### Status model

`status`:

- `active`
- `disabled`

`installation_state`:

- `not_started`
- `needs_config`
- `needs_auth`
- `ready`
- `error`

`health_state`:

- `unknown`
- `ok`
- `reauth_required`
- `error`

These must remain separate.

Meaning:

- `status` answers whether Agent OS locally enables the integration
- `installation_state` answers whether setup flow is complete
- `health_state` answers whether the installed integration is currently healthy

### `agent_os_integration_tools`

Represents the current tool catalog snapshot exposed by one Agent integration instance.

Recommended minimum fields:

- `id`
- `integration_id`
- `tool_key`
- `tool_name`
- `tool_kind`
- `risk_level`
- `execution_mode`
- `supports_immediate_execution`
- `raw_descriptor`
- `synced_at`

This table exists so Agent OS can reason about:

- tools that exist but are not enabled
- wrapper catalog changes
- stable local policy decisions independent of wrapper availability

### `agent_os_tool_bindings`

Represents one Agent governance decision about one tool exposed by one integration instance.

Recommended minimum fields:

- `id`
- `agent_id`
- `integration_id`
- `integration_tool_id`
- `status`
- `execution_policy`
- `trigger_policy`
- `created_by`
- `created_at`
- `updated_at`

Recommended minimum policy fields:

`status`:

- `enabled`
- `disabled`

`execution_policy`:

- `allow`
- `draft_required`
- `blocked`

`trigger_policy`:

- `manual_only`
- `agent_may_suggest`
- `agent_may_execute`

## Why Tool Snapshot And Tool Binding Must Be Separate

`agent_os_integration_tools` and `agent_os_tool_bindings` should not be merged.

Reason:

- tool snapshot answers what exists
- tool binding answers what Agent OS decided to enable and how it may be used

Without a snapshot table:

- Agent OS cannot represent tools that exist but are not enabled
- wrapper catalog changes become hard to detect
- binding records become overloaded with both catalog and policy semantics

## Lifecycle

### 1. Install integration

Create:

- `agent_os_integrations`

Then immediately synchronize wrapper state and tool catalog:

- fetch setup status
- fetch tool list
- write `agent_os_integration_tools`

Do not automatically create tool bindings at install time.

### 2. Complete config or authorization

Update:

- `config`
- `credential_state`
- `installation_state`
- `health_state`
- `authorized_at`

Then resync wrapper tool catalog into:

- `agent_os_integration_tools`

### 3. Enable tools

When Agent or admin decides to enable a tool:

- create or update `agent_os_tool_bindings`

This is the point where candidate tools become actual Agent capabilities.

### 4. Recheck or refresh

On recheck:

- update `agent_os_integrations`
- upsert `agent_os_integration_tools`

Do not automatically overwrite `agent_os_tool_bindings` policy fields.

If a previously known tool disappears from the wrapper:

- mark the binding disabled or stale
- do not silently delete governance history

### 5. Uninstall

Default behavior should be soft disable:

- `agent_os_integrations.status = disabled`
- related tool bindings become `disabled`

Hard deletion should be explicit and exceptional.

## Dialogue-Guided Installation

This model preserves the original wrapper value.

Agent can still:

1. infer a needed integration from dialogue
2. inspect current installation state
3. explain what is missing
4. guide config or authorization
5. validate readiness
6. propose tool enablement

The difference is only ownership:

- installation truth is now Agent-scoped instead of org-scoped

## Migration Direction

This design implies a future migration away from:

- `agent_os_service_bindings`
- org-scoped installation assumptions
- `integration_installations` as Agent OS truth

Recommended migration direction:

1. introduce `agent_os_integrations`
2. introduce `agent_os_integration_tools`
3. keep `agent_os_tool_bindings`, but re-anchor it to Agent integration instances
4. phase out `agent_os_service_bindings`

## Out Of Scope

This design does not define:

- exact credential secret storage implementation
- direct MCP mode without wrapper
- UI flows
- detailed migration SQL
- execution adapter implementation details

## Final Position

Agent OS should keep the managed wrapper concept, but change the installation ownership model.

The correct next-stage architecture is:

- wrapper remains the install/status exposure surface
- Agent becomes the installation and tool-governance owner
- platform shared installation state is removed from Agent OS truth

