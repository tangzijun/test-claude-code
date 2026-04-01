# Org Conversation Routing Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove the legacy `/chat` entry flow and make enterprise-scoped agent and conversation routes the only way to start and continue chat sessions.

**Architecture:** Keep the existing chat rendering stack, but re-anchor routing and navigation around `/orgs/:orgId/agents/:agentId` and `/orgs/:orgId/conversations/:conversationId`. Conversation creation remains API-driven, but every request must carry explicit `orgId` and `agentId`, and all redirects should resolve to the user's enterprise context instead of `/chat`.

**Tech Stack:** Next.js 16 App Router, Bun, TypeScript, Drizzle ORM, better-auth, Vercel AI SDK.

---

### Task 1: Lock conversation APIs to org-scoped parameters

**Files:**
- Modify: `src/app/api/conversations/route.ts`
- Modify: `src/app/api/conversations/[id]/route.ts`
- Modify: `src/app/api/conversations/route.test.ts`

- [ ] **Step 1: Add failing tests for org-scoped conversation listing and payload shape**
- [ ] **Step 2: Run `bun test src/app/api/conversations/route.test.ts` and confirm failure**
- [ ] **Step 3: Require `orgId` on conversation listing and support `agentId` filtering instead of legacy `skillId`**
- [ ] **Step 4: Return `orgId` and `agentId` from the conversation detail API for downstream route-aware UIs**
- [ ] **Step 5: Run `bun test src/app/api/conversations/route.test.ts` and make it pass**
- [ ] **Step 6: Commit**

### Task 2: Mount org-scoped conversation pages on top of the existing chat UI

**Files:**
- Create: `src/app/orgs/[orgId]/conversations/page.tsx`
- Create: `src/app/orgs/[orgId]/conversations/[conversationId]/page.tsx`
- Create: `src/app/orgs/[orgId]/conversations/[conversationId]/layout.tsx`
- Modify: `src/components/chat/chat-route-layout.tsx`
- Modify: `src/components/chat/agent-sidebar.tsx`
- Modify: `src/components/chat/conversation-view.tsx`

- [ ] **Step 1: Reuse the existing conversation page renderer under `/orgs/:orgId/conversations/:conversationId`**
- [ ] **Step 2: Teach the chat route layout to resolve conversation context from the new pathname shape**
- [ ] **Step 3: Make the agent sidebar list and create conversations via `{ orgId, agentId }` and navigate to `/orgs/:orgId/conversations/:conversationId`**
- [ ] **Step 4: Update conversation page back-links to return to `/orgs/:orgId/agents/:agentId`**
- [ ] **Step 5: Add an `/orgs/:orgId/conversations` convenience redirect to `/orgs/:orgId/agents`**
- [ ] **Step 6: Smoke-check route imports with `bun -e`**
- [ ] **Step 7: Commit**

### Task 3: Remove legacy `/chat` entrypoints and redirect users into org routes

**Files:**
- Modify: `src/app/page.tsx`
- Modify: `src/proxy.ts`
- Modify: `src/app/auth/login/page.tsx`
- Modify: `src/app/auth/complete-profile/page.tsx`
- Modify: `src/app/auth/register-org/page.tsx`
- Modify: `src/app/auth/bind-invite/page.tsx`
- Modify: `src/app/orgs/[orgId]/agents/[agentId]/page.tsx`
- Delete or repurpose: `src/app/chat/page.tsx`
- Delete or repurpose: `src/app/chat/layout.tsx`
- Delete or repurpose: `src/app/chat/[conversationId]/page.tsx`

- [ ] **Step 1: Add a shared server-side redirect helper or inline lookup for “first org agents page”**
- [ ] **Step 2: Replace all post-auth and middleware redirects that still point at `/chat`**
- [ ] **Step 3: Add a “开始对话” action on `/orgs/:orgId/agents/:agentId`**
- [ ] **Step 4: Remove direct `/chat` page entrypoints so the route is no longer a product surface**
- [ ] **Step 5: Run focused tests and import smoke checks**
- [ ] **Step 6: Commit**
