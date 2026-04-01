# Multi-Org Agent Model Design

Date: 2026-04-02
Status: Draft for review
Scope: Enterprise tenant model refactor, agent ownership, conversation ownership, billing attribution, route structure, and removal of team/MCP concepts.

## Background

The current project assumes a single-enterprise membership model for each user:

- `org_members.userId` is unique, so one user can belong to only one org.
- Billing and subscription helpers infer org context from `userId`.
- Chat billing uses the user's inferred org rather than a resource-owned org.
- Team and MCP concepts add an extra sharing layer between orgs and skills.

This no longer matches the target product direction.

## Target Product Direction

The system should support these business rules:

1. One user can create or join multiple enterprises.
2. Enterprise context is explicit in the URL, not inferred from the user record.
3. Team is removed from the product model.
4. MCP server is removed from the product model.
5. Agent must belong to an enterprise.
6. Personal agents no longer exist.
7. Only `owner`, `admin`, and `agent_admin` can manage agents.
8. All enterprise members can see and use all agents in that enterprise.
9. A conversation belongs to an agent.
10. Billing belongs to the enterprise that owns the agent.
11. A conversation cannot switch to a different agent after creation.

## Goals

1. Replace the current single-org user model with a multi-org membership model.
2. Make org ownership explicit on all enterprise-owned resources.
3. Remove team and MCP concepts from the core domain.
4. Make agent the primary enterprise asset.
5. Ensure chat and billing attribution are stable and auditable.
6. Make enterprise context explicit in routes and API boundaries.

## Non-Goals

1. Rebuilding the existing billing tables from scratch.
2. Introducing personal agents alongside enterprise agents.
3. Keeping team-based sharing as a compatibility feature.
4. Keeping MCP loading in chat as a compatibility feature.
5. Solving every naming inconsistency in one migration step.

## Final Domain Model

After the refactor, the domain should be reduced to these core entities:

- `org`
  - Enterprise tenant
  - Owns members, agents, billing state, subscriptions, transactions
- `org_member`
  - Membership of a user in a specific enterprise
  - Stores org-scoped role
- `agent`
  - Enterprise-owned AI asset
  - Used by all enterprise members
- `conversation`
  - Belongs to one agent
  - Stores org attribution redundantly
- `ai_usage_log`
  - Belongs to one org, one agent, one conversation, one user

Target relationships:

- `user <-> org` through `org_members` (many-to-many)
- `org -> agent` (one-to-many)
- `agent -> conversation` (one-to-many)
- `org -> billing/subscription/transactions` (one-to-many)

## Roles and Permissions

Org-scoped roles become:

- `owner`
- `admin`
- `agent_admin`
- `member`

Permission matrix:

| Capability | owner | admin | agent_admin | member |
| --- | --- | --- | --- | --- |
| View agents | yes | yes | yes | yes |
| Use agents | yes | yes | yes | yes |
| Create agents | yes | yes | yes | no |
| Edit agents | yes | yes | yes | no |
| Delete agents | yes | yes | yes | no |
| Manage members | yes | yes | no | no |
| Manage billing | yes | yes | no | no |
| Manage org settings | yes | yes | no | no |

Notes:

- Agent management rights come from org role, not from resource creator ownership.
- Agent is an enterprise asset, not a personal asset.
- `agent_admin` exists specifically to manage agents without granting broader org governance permissions.

## Route Model

Enterprise context is explicit in the URL.

Target route examples:

- `/orgs/:orgId/agents`
- `/orgs/:orgId/agents/:agentId`
- `/orgs/:orgId/conversations`
- `/orgs/:orgId/conversations/:conversationId`
- `/orgs/:orgId/members`
- `/orgs/:orgId/billing`
- `/orgs/:orgId/settings`

Rules:

1. The current org is not persisted on the `user` table.
2. URL is the authoritative UI context.
3. Cookie/session may remember the last visited org only for convenience redirects.
4. URL context is never used alone for authorization; every request must still validate membership.

## Data Model Changes

### 1. `org_members`

Current issue:

- `userId` is unique, preventing multi-org membership.

Required changes:

- Remove `userId` unique constraint.
- Add unique constraint on `(orgId, userId)`.
- Expand `role` to support `owner`, `admin`, `agent_admin`, `member`.

Result:

- A single user can belong to multiple orgs.
- Membership and role become org-scoped facts.

### 2. `skills` evolves into enterprise `agents`

Recommended transition strategy:

- Keep the existing physical table temporarily.
- Treat the table as the enterprise agent store at the business layer.

Required schema changes:

- Add `orgId`.
- Remove `teamId`.
- Keep `userId`, but redefine it semantically as `createdBy` in code.

Result:

- Agent belongs to exactly one org.
- Agent creation metadata remains available.
- No personal or team-owned agent path remains.

### 3. `conversations`

Required changes:

- Add `agentId`.
- Add `orgId`.
- Keep `userId` as the user who started the conversation.

Rules:

- Conversation is created against one agent.
- `conversation.orgId` is copied from `agent.orgId` at creation time.
- Conversation cannot later be reassigned to another agent.

Reason for redundant `orgId`:

- Simpler filtering
- Simpler billing attribution
- More reliable historical audit data

### 4. `ai_usage_logs`

Required shape:

- `orgId`
- `agentId`
- `conversationId`
- `userId`
- token usage fields
- cost fields

Reason:

- Enterprise billing reports require org-level grouping.
- Product analytics require agent-level grouping.
- User usage reports require user-level grouping.

### 5. Remove team-related structures

Remove:

- `teams`
- `team_members`
- `skills.teamId`
- all team pages and APIs
- any skill visibility logic based on team membership

Reason:

- Team is no longer part of the target product model.
- Keeping it as a partial compatibility layer will preserve unnecessary complexity.

### 6. Remove MCP-related structures

Remove:

- `mcp_servers`
- all MCP pages and APIs
- all chat-time MCP tool loading and connection logic

Reason:

- MCP is explicitly out of scope for the target product.
- Chat flow should simplify to enterprise-owned agent + model prompt only.

### 7. Keep billing structures largely intact

Keep:

- `plans`
- `org_subscriptions`
- `org_balance`
- `org_transactions`
- `payment_orders`

Reason:

- These are already org-scoped and compatible with multi-org membership.
- The main required change is upstream attribution, not the billing ledger model itself.

## Authorization Model

All enterprise operations must authorize against explicit `orgId`.

Required authorization helpers:

- `requireOrgMember(orgId)`
- `requireOrgRole(orgId, roles)`
- `requireAgentManagePermission(orgId)`
- `requireOrgManagePermission(orgId)`

Behavior:

- Membership checks must validate that the current user belongs to the org from the URL or resource.
- Role checks must be org-scoped.
- No helper may infer the org from `userId` alone.

Resource checks:

- Every resource lookup must validate that the resource belongs to the org in the URL.
- Example: editing an agent requires both:
  - user has agent-manage permission in `orgId`
  - `agent.orgId === orgId`

## API Boundary Rules

All enterprise-owned APIs must take explicit `orgId`.

Target examples:

- `GET /api/orgs/:orgId/agents`
- `POST /api/orgs/:orgId/agents`
- `PATCH /api/orgs/:orgId/agents/:agentId`
- `GET /api/orgs/:orgId/conversations`
- `POST /api/orgs/:orgId/conversations`
- `POST /api/orgs/:orgId/chat`
- `GET /api/orgs/:orgId/members`
- `GET /api/orgs/:orgId/billing/...`

Must remove these patterns:

- `getOrgForUser(userId)` as an authoritative enterprise resolver
- membership helpers that call `.where(eq(orgMembers.userId, user.id)).limit(1)` and assume a single org
- any enterprise-domain write path that does not include explicit org context

## Agent Behavior

Rules:

1. Agent belongs to one org.
2. Agent is visible to all members of that org.
3. Agent is usable by all members of that org.
4. Agent can be created, edited, and deleted only by `owner`, `admin`, or `agent_admin`.
5. Agent management rights are role-based, not creator-based.

Implication:

- Enterprise members can start conversations with any visible agent in the org.
- There is no extra per-agent authorization layer in this version.

## Conversation Lifecycle

Conversation creation flow:

1. Request is made under `/orgs/:orgId/...`.
2. Server validates current user is a member of `orgId`.
3. Server loads `agentId` and validates `agent.orgId === orgId`.
4. Server creates conversation with:
   - `agentId`
   - `orgId = agent.orgId`
   - `userId = current user`
5. Future messages always use the stored conversation ownership.

Hard rule:

- A conversation cannot switch agents after creation.
- If the user wants to use another agent, a new conversation is required.

Reason:

- Prevent mixed attribution
- Preserve prompt integrity
- Preserve billing integrity

## Chat and Billing Flow

Authoritative attribution chain:

`conversation -> agent -> org`

Message send flow:

1. Load conversation by `conversationId`.
2. Validate current user belongs to `conversation.orgId`.
3. Load agent by `conversation.agentId`.
4. Build prompt from the agent.
5. Execute model call.
6. Record usage with `orgId`, `agentId`, `conversationId`, `userId`.
7. Deduct cost from `conversation.orgId`.

Billing rules:

- Billing always belongs to the org that owns the agent.
- Billing never depends on a user default org.
- Billing never depends on the currently selected org in UI state after conversation creation.

Deduction rules remain:

- consume `quotaBalance` first
- then consume `balance`

## Reporting Implications

The model enables clear reporting without runtime inference:

- org-level usage and billing
- agent-level usage and cost
- user-level usage within each org
- conversation history filtered by org

Because `orgId` and `agentId` are stored redundantly on historical records, reports remain stable even if agents are later deleted or renamed.

## Migration Strategy

This should be implemented as a staged migration, not a hard rewrite.

### Phase 1: Schema preparation

- Make `org_members` multi-org capable.
- Add `agent_admin` role support.
- Add `orgId` to the current skill/agent table.
- Remove `teamId` from the current skill/agent model.
- Add `agentId` and `orgId` to conversations.
- Ensure usage logs contain `orgId`, `agentId`, `conversationId`, `userId`.

### Phase 2: Backend authorization and resource attribution

- Add explicit org-scoped authorization helpers.
- Refactor APIs to require `orgId`.
- Refactor chat flow to use `conversation.orgId` / `agent.orgId`.
- Remove all single-org inference helpers from critical paths.

### Phase 3: Frontend route conversion

- Move enterprise UI to `/orgs/:orgId/...` routes.
- Add org selection entry point.
- Limit all enterprise pages to current route org context.

### Phase 4: Product simplification cleanup

- Remove team pages, APIs, and logic.
- Remove MCP pages, APIs, and logic.
- Remove chat-time MCP integration code.

### Phase 5: Naming cleanup

- Continue treating `skills` as business-layer `agents`.
- Optionally rename physical tables and route segments later after the behavior migration is stable.

## Recommended Implementation Order

1. Schema and data migration groundwork
2. Auth helper refactor
3. Agent CRUD refactor
4. Conversation creation refactor
5. Chat and billing refactor
6. Org member management
7. Route and navigation migration
8. Team/MCP removal
9. Naming cleanup

## Risks

### 1. Residual single-org assumptions

Risk:

- Legacy code paths may still infer a single org from user ID.

Mitigation:

- Search for all direct `orgMembers.userId` single-row lookups.
- Replace enterprise-domain inference helpers early.

### 2. Historical data gaps

Risk:

- Existing conversations and skills may not have sufficient org attribution.

Mitigation:

- Backfill from current ownership before switching runtime logic.
- Keep redundant org attribution on conversations and usage logs.

### 3. Mixed old/new routing during migration

Risk:

- Old pages may still operate outside explicit org context.

Mitigation:

- Treat old routes as transitional.
- Move billing and chat to explicit org routes early.

### 4. Team/MCP partial compatibility drag

Risk:

- Leaving team or MCP partially active will preserve branching complexity.

Mitigation:

- Prefer hard removal over compatibility shims once replacement flows exist.

## Success Criteria

The migration is successful when:

1. A single user can belong to multiple orgs.
2. Enterprise access is always determined by explicit `orgId` membership checks.
3. Agent is an enterprise-owned resource.
4. Team and MCP concepts are removed from runtime behavior.
5. Every conversation belongs to one agent and one org.
6. Every usage record and charge is attributable to a specific org and agent.
7. No billing path depends on `user -> single org` inference.
8. Enterprise pages only show data for the current route org.

## Open Implementation Notes

1. Existing `skills` can remain physically named as-is during migration, but business-layer naming should shift to `agent` as soon as practical.
2. Existing billing tables are compatible with the target model and should be preserved.
3. Cookie-based "last visited org" is acceptable only as a navigation convenience, not as a domain fact.
4. Conversation immutability with respect to agent choice should be enforced at both UI and API layers.
