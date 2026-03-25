# Agent OS Tool Marketplace And Managed MCP Roadmap

> Status: Supplemental / Earlier Roadmap
> Read current integration boundary first:
> - [2026-03-25-agent-scoped-managed-mcp-integration-design.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-scoped-managed-mcp-integration-design.md)

## Goal

Provide a staged roadmap for evolving `Agent OS / Digital Employee` from the current tool-executor foundation into a marketplace-driven, governance-aware external tool platform that:

- supports managed integration installation flows
- allows org admins to govern tool access for digital employees
- expands toward a broader enterprise integration ecosystem over time
- can add direct standard MCP compatibility later, after the managed path is stable

This roadmap complements the architecture spec and the first implementation plan. It describes how the system should evolve in phases rather than treating the full marketplace vision as one implementation slice.

## Phase 1: Foundation

### Objective

Establish the minimum persisted governance model required to stop treating external tools as hard-coded exceptions.

### Scope

- persist `IntegrationInstallation`
- persist `DigitalEmployeeToolBinding`
- keep marketplace integration and tool catalog code-seeded
- add Agent OS installation/binding policy gate before external execution
- keep current platform tools local
- add one generic managed integration skeleton

### Expected Outcomes

- external tool execution is gated by Agent OS policy
- org-level installation state exists
- employee-level tool eligibility exists
- marketplace and installation concepts exist in the model even if UI is minimal

### Explicit Non-Goals

- real DingTalk OAuth
- full marketplace UI
- org/team default tool sets
- third-party publishing
- secret-vault integration

## Phase 2: Managed Integration MVP

### Objective

Validate the architecture with one real managed integration path rather than expanding the catalog breadth-first.

### Scope

- implement one managed wrapper integration end to end
- expose setup schema / setup status / validation interfaces
- add installation health refresh
- support guided install flow for org admins
- validate one real remote managed wrapper governance loop without requiring business tool execution

### Candidate First Tools

- `external.message.send`
- `external.report.fetch`

### Expected Outcomes

- org admin can initiate a managed wrapper installation from conversation or admin UI
- Agent OS can detect missing setup and explain next steps
- one real managed wrapper can complete install, authorize, recheck, and binding under installation/policy

### Risks To Watch

- auth lifecycle complexity
- mismatch between wrapper state and real provider state
- overcoupling the first managed integration to one vendor-specific wrapper shape

## Phase 3: Marketplace MVP

### Objective

Expose the integration model as a usable product surface inside Agent OS.

### Scope

- marketplace integration list UI
- managed integration-first product wording
- installation management page
- employee tool binding UI
- health/error visibility
- admin workflows for enable/disable and recheck

### Expected Outcomes

- admins can discover integrations in-product
- admins can see installation state and available tools
- admins can bind tools to employees without direct database or seed changes

### Recommended UX Distinctions

- `Managed Integration`
  - guided setup
  - health and validation support
  - better admin experience

- `Direct MCP`
  - defer product exposure until after managed installation is stable

## Phase 4: Ecosystem Expansion

### Objective

Turn the tool system into a broader enterprise integration platform rather than a small curated list.

### Scope

- private org-level or team-level tool catalogs
- org/team default tool sets
- richer managed-wrapper packaging rules
- third-party integration publishing model
- better secret handling / vault integration
- analytics for installation usage and failure trends
- richer installation health states and recovery flows

### Expected Outcomes

- platform can host official and private integrations
- governance scales beyond one employee at a time
- more integrations can enter the ecosystem without requiring deep custom work inside Agent OS

## Cross-Phase Design Guardrails

These constraints should remain stable across phases.

### 0. Managed wrappers come first

- current implementation work should assume `Managed Integration` only
- direct MCP remains a roadmap item, not a parallel delivery track
- marketplace and UI wording should not imply that direct MCP is already supported

### 1. Agent OS continues to own governance

Even when third-party MCP providers are used:

- installation state
- employee eligibility
- execution policy
- run/audit/failure persistence

must remain controlled by Agent OS.

### 2. Platform tools remain local unless there is a strong reason not to

Do not force internal tools such as `task.create` and `persona.update` into MCP just to make the architecture look uniform.

### 3. Managed wrappers remain additive

Managed wrappers should extend standard MCP providers with governance/install metadata, not replace the standard MCP execution model with a proprietary runtime protocol.

### 4. Installation and binding stay separate

Do not merge:

- org-level integration auth/config
- employee-level tool eligibility

These need to remain distinct as the system grows.

## Recommended Sequence

If roadmap prioritization needs to stay tight, the order should be:

1. Foundation
2. Managed wrapper MVP
3. Marketplace MVP
4. Direct MCP compatibility
5. Ecosystem expansion

This sequence validates the architecture with one real integration before investing heavily in product surfaces or broad ecosystem features.

## Current Status

As of `2026-03-22`, the system has completed the core of `Phase 1` and most of the platform-side work in `Phase 2`.

### Completed

- persisted `IntegrationInstallation`
- persisted `DigitalEmployeeToolBinding`
- persisted platform-level `managed_integrations_catalog`
- Agent OS installation/binding policy gate before external tool use
- org-admin APIs for:
  - listing managed integrations
  - saving installation config
  - rechecking installation health
  - completing authorization
  - saving employee tool bindings
- org-level managed integrations page
- digital employee detail integration panel and focus handoff from org pages
- signed callback `state` and managed integration callback contract
- managed wrapper governance loop across process boundary:
  - setup schema
  - setup status
  - validate/apply setup
  - recheck
  - complete authorization
- independent wrapper demo/harness for platform debugging
- mock authorization start/callback flow for end-to-end platform validation

### Current Boundary

The current managed-wrapper implementation is intentionally scoped as a governance and authorization harness:

- wrapper stores config/auth state
- wrapper exposes setup schema/status/validate and mock authorization endpoints
- wrapper does **not** implement real DingTalk business APIs
- Agent OS product wording now treats org pages as service-level setup surfaces and employee pages as tool-binding surfaces

### Not Yet Done

- real DingTalk OAuth / token exchange
- real provider business tool execution
- catalog authoring/admin backend beyond development seeding
- direct MCP compatibility
- org/team default tool sets
- secret vault integration

### Roadmap Position

The system is now best described as:

- `Phase 1: Foundation` complete
- `Phase 2: Managed Integration MVP` largely complete on the Agent OS platform side
- next work should either:
  - finish `Phase 2` by integrating a real provider behind the wrapper, or
  - package the current MVP more cleanly for internal rollout and review
