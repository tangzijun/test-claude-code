# Frontend Architecture Reviewer — Project Memory

## Project Identity
- Next.js 16 App Router, React 19, TypeScript strict, Bun runtime
- Enterprise skills platform — browser extension backend, users create AI "skills" and chat with them
- MySQL 8 + Drizzle ORM, better-auth (SMS + WeChat), Vercel AI SDK, shadcn/ui + Tailwind v4
- Path alias: `@/*` → `./src/*`

## Confirmed Key Patterns

### Auth
- `getUser()` / `getSession()` from `src/lib/auth-server.ts` — used in every protected API route (consistent)
- Middleware in `src/proxy.ts` (not `middleware.ts`) — protects `/console` and `/chat` routes; also handles `/auth/complete-profile` redirect for users without a name
- better-auth config in `src/lib/auth.ts`; client in `src/lib/auth-client.ts`

### Database
- Single schema file: `src/lib/db/schema.ts`
- Lazy-initialized pool + Proxy pattern in `src/lib/db/index.ts` — avoids eager init in middleware
- Core tables: user, session, account, verification (better-auth), skills, skillDocuments, conversations, conversationSkills (join table, unused in chat route), messages, chatAttachments, organizations, organizationMembers, mcpServers

### Data Fetching Split
- Server Components fetch directly from DB (conversation page, skill edit page, etc.)
- Client Components use TanStack Query hooks from `src/hooks/` with initialData passed from server
- TanStack Query wraps entire tree via `src/providers/query-provider.tsx` in root layout

### Hooks/Query Key Architecture
- `src/hooks/query-keys.ts` — centralised key factory (skillKeys, mcpServerKeys, documentKeys, organizationKeys, orgSkillKeys, etc.)
- Hooks in `src/hooks/use-skills.ts`, `use-organizations.ts`, `use-org-skills.ts`, `use-mcp-servers.ts`, `use-documents.ts`, `use-org-mcp-servers.ts`
- Optimistic updates with `onMutate`/rollback on toggles and deletes

### AI Integration
- `/api/chat` route: auth → conversation ownership → skill auth (personal or org member) → build system prompt → load MCP servers → `streamText()` → `toUIMessageStreamResponse()`
- MCP clients created per-request (no connection pooling) — identified anti-pattern
- Document content fetched from OSS URLs at request time (network call on every message) — no caching
- `src/lib/ai/gateway.ts` is a thin re-export of `@ai-sdk/gateway`

### Skills Filesystem Layer
- Skills stored in both DB and filesystem (`data/skills/{userId}/{skillId}/SKILL.md`)
- `src/lib/skills/` — config.ts, filesystem.ts, parser.ts, prompt-builder.ts, upload-document.ts
- Filesystem ops fire-and-forget in API routes (errors are swallowed)
- Org skills do NOT sync to filesystem — divergence from personal skills

### Key Issues Identified (2026-02-22 review)
1. `conversationSkills` table exists in schema but is NOT used in `/api/chat` — only `conversation.skillId` (single skill) is used; multi-skill architecture is incomplete
2. MCP clients created fresh every request — no pooling; can cause connection flooding
3. Document text fetched from OSS on every `/api/chat` call — needs caching
4. `/api/conversations` POST doesn't check org skills ownership (only personal skill ownership)
5. `conversations.skillId` is a legacy single-skill FK; `conversationSkills` join table intended for multi-skill but unused
6. No input validation library (Zod is a dependency but unused in API routes)
7. OSS files uploaded with public-read ACL — all user documents are publicly accessible by URL
8. `MODELS` array duplicated in `chat-input-card.tsx` and `skill-form.tsx` — should be a shared constant
9. Date grouping logic in `ChatSidebar` uses raw `new Date()` instead of `date-fns`
10. `chat/page.tsx` uses `"use client"` unnecessarily for a page that could be hybrid
11. `/api/skills/list` and `/api/skills/console` are effectively duplicates — could be unified with a `?context=` param
12. `McpServer.config` typed as `unknown` — no runtime validation of MCP config structure
13. No Suspense boundaries around data-fetching Client Components

## File Locations Quick Reference
- Root layout: `src/app/layout.tsx`
- Middleware: `src/proxy.ts` (imported by `middleware.ts` if present — check)
- DB layer: `src/lib/db/index.ts`, `src/lib/db/schema.ts`
- Auth: `src/lib/auth.ts`, `src/lib/auth-client.ts`, `src/lib/auth-server.ts`
- Chat API: `src/app/api/chat/route.ts`
- Skills API: `src/app/api/skills/`, `src/app/api/organizations/[id]/skills/`
- Chat UI: `src/components/chat/` (chat-interface.tsx, chat-input-card.tsx, message-bubble.tsx, chat-sidebar.tsx)
- OSS: `src/lib/oss.ts`
