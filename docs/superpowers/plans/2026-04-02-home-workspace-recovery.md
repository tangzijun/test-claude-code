# Home Workspace Recovery Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restore the logged-in `/` experience as a dedicated Agent workspace home instead of redirecting users into `/console`.

**Architecture:** Keep the current org-scoped runtime model and rebuild only the homepage experience on top of it. The public landing page remains at `/` for logged-out users; logged-in users with org membership render a new client workspace page that defaults to the first org, preserves search/category filtering, and opens org-scoped conversations.

**Tech Stack:** Next.js App Router, React client components, React Query, Drizzle ORM, Bun tests

---

### Task 1: Add workspace homepage shell

**Files:**
- Create: `src/components/home/logged-in-home.tsx`
- Modify: `src/app/page.tsx`
- Test: `src/app/page.tsx` smoke via import

- [ ] Read the current `/` and org-agent pages to identify reusable data and navigation paths.
- [ ] Implement a logged-in homepage client component with search, category tabs, default-org agent grid, and explicit links to control panel routes.
- [ ] Update `src/app/page.tsx` to keep the public landing page for anonymous users and render the logged-in workspace for members.
- [ ] Run an import smoke check for the new homepage component and `src/app/page.tsx`.
- [ ] Commit the homepage shell changes.

### Task 2: Restore homepage conversation entry behavior

**Files:**
- Modify: `src/components/home/logged-in-home.tsx`
- Modify: `src/app/api/conversations/route.ts` (only if contract mismatch is found)
- Test: existing `src/app/api/conversations/route.test.ts`

- [ ] Reuse the old homepage behavior to open the latest conversation for the selected agent when one exists.
- [ ] Fall back to creating a new conversation with explicit `orgId` and `agentId`.
- [ ] Keep routing on the new org-scoped conversation URLs.
- [ ] Run the conversation route tests to ensure the contract still matches.
- [ ] Commit the conversation-entry changes.

### Task 3: Align logged-in redirects with restored homepage

**Files:**
- Modify: `src/app/auth/login/page.tsx`
- Modify: `src/app/auth/complete-profile/page.tsx`
- Modify: `src/app/auth/register-org/page.tsx`
- Modify: `src/app/auth/bind-invite/page.tsx`
- Modify: `src/app/invite/[code]/page.tsx`

- [ ] Audit all auth and org-entry redirects that currently send users to `/console`.
- [ ] Change default post-login and post-org-binding redirects to `/`.
- [ ] Preserve explicit safe redirects when provided.
- [ ] Smoke check the touched route modules.
- [ ] Commit the redirect alignment.

### Task 4: Verify recovered homepage flow

**Files:**
- Test: `src/app/api/conversations/route.test.ts`
- Test: homepage imports and any touched route imports

- [ ] Run `bun test src/app/api/conversations/route.test.ts`.
- [ ] Run import smoke checks for the new homepage and touched auth routes.
- [ ] Manually review the diff to ensure `/console` remains a separate control surface, not the default homepage.
- [ ] Leave existing unrelated workspace changes untouched.
