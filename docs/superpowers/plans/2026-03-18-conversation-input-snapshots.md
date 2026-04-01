# Conversation Input Snapshots Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let admins inspect the exact per-request prompt payload sent to the model for each chat turn.

**Architecture:** Persist a new per-turn input snapshot record right before `streamText()` runs, after system prompt assembly and attachment text injection. Expose snapshots through the existing conversation-stats detail API and render them in the admin detail dialog.

**Tech Stack:** Next.js App Router, Bun test, Drizzle ORM, MySQL, Vercel AI SDK, React

---

### Task 1: Lock snapshot shape with a small unit test

**Files:**
- Create: `src/lib/ai/input-snapshot.test.ts`
- Create: `src/lib/ai/input-snapshot.ts`

- [ ] **Step 1: Write the failing test**
- [ ] **Step 2: Run `bun test src/lib/ai/input-snapshot.test.ts` and verify it fails**
- [ ] **Step 3: Implement minimal snapshot serializer**
- [ ] **Step 4: Run `bun test src/lib/ai/input-snapshot.test.ts` and verify it passes**

### Task 2: Persist per-turn snapshots in chat flow

**Files:**
- Modify: `src/lib/db/schema.ts`
- Create: `drizzle/migrations/0021_add_conversation_input_snapshots.sql`
- Modify: `src/app/api/chat/route.ts`

- [ ] **Step 1: Add Drizzle schema and SQL migration for `conversation_input_snapshots`**
- [ ] **Step 2: Save a snapshot after final prompt assembly and before `streamText()`**
- [ ] **Step 3: Keep the saved snapshot associated with the user message and model**

### Task 3: Show snapshots in admin conversation detail

**Files:**
- Modify: `src/app/api/conversation-stats/[id]/route.ts`
- Modify: `src/components/conversation-stats/conversation-stats-dashboard.tsx`

- [ ] **Step 1: Extend the admin detail API to return snapshots**
- [ ] **Step 2: Render a per-turn “原始输入” section in the dialog**
- [ ] **Step 3: Gracefully handle old conversations with no snapshots**

### Task 4: Verify end to end

**Files:**
- Modify: none

- [ ] **Step 1: Run `bun test src/lib/ai/input-snapshot.test.ts`**
- [ ] **Step 2: Run `bun run lint`**
- [ ] **Step 3: Note any verification gaps if the environment blocks full testing**
