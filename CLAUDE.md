# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
bun dev              # Start development server (port 3000)
bun run build        # Production build
bun run lint         # Run ESLint
bun run test:e2e     # Run Playwright e2e tests (headless)
bun run test:e2e:ui  # Run Playwright in interactive UI mode
```

To run a single Playwright test file:
```bash
bunx playwright test e2e/auth.spec.ts
```

Database migrations are managed via Drizzle Kit with `drizzle.config.ts` pointing to `./supabase/migrations`.

## Architecture

This is a Next.js 16 App Router application for creating and chatting with custom AI "skills" — user-defined AI personas with system prompts, model selection, and document-based knowledge bases.

### Tech Stack
- **Runtime**: Bun, Next.js 16 (React 19), TypeScript strict
- **Database**: PostgreSQL via Supabase + Drizzle ORM (`src/lib/db/`)
- **Auth**: Supabase OAuth (GitHub/Google) with SSR cookie sessions
- **AI**: Vercel AI SDK (`ai`, `@ai-sdk/gateway`) with streaming via `streamText()`
- **UI**: shadcn/ui (New York style) + Tailwind CSS v4 + Radix UI primitives

### Data Model (`src/lib/db/schema.ts`)
Five tables with cascade deletes: `profiles` → `skills` → `skill_documents` and `conversations` → `messages`. Skills also have conversations linked by `skillId`.

### Key Data Flows

**Chat**: User selects a skill → conversation is created → messages sent to `/api/chat` → API verifies ownership, builds system prompt with injected document content, streams response via AI SDK, auto-saves messages, auto-generates title on first message.

**Skill management**: CRUD at `/api/skills/` and `/api/skills/[id]`. Document uploads go to `/api/documents/upload`, content is extracted and stored in `skill_documents.content` for context injection.

### Route Structure
- `/` — Landing page (public)
- `/auth/login` — OAuth login
- `/auth/callback` — OAuth callback handler (route handler)
- `/dashboard` — Skills list; `/dashboard/skills/new` and `/dashboard/skills/[id]` for CRUD
- `/chat` — Skill selection; `/chat/[conversationId]` — conversation UI
- `/api/chat` — Streaming chat (POST)
- `/api/conversations` — Create/list conversations
- `/api/skills/`, `/api/skills/list`, `/api/skills/[id]` — Skill CRUD
- `/api/documents/`, `/api/documents/[id]`, `/api/documents/upload` — Document management

Routes under `/dashboard` and `/chat` are protected by `src/middleware.ts` via Supabase session check.

### Supabase Clients
Two separate clients exist: `src/lib/supabase/server.ts` for Server Components/Route Handlers (reads cookies), and `src/lib/supabase/client.ts` for Client Components (`createBrowserClient`). Always use the server client in API routes and server components.

### AI Gateway
`src/lib/ai/gateway.ts` exports the Vercel AI Gateway instance. Model IDs are passed as strings (e.g. `"claude-sonnet-4-5"`, `"gpt-4o"`) and resolved through the gateway.

### Path Aliases
`@/*` maps to `./src/*` (configured in `tsconfig.json`).

## Environment Variables
Required in `.env.local`:
- `DATABASE_URL` — PostgreSQL connection string
- `NEXT_PUBLIC_SUPABASE_URL` — Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase anon key

## Testing
Playwright tests live in `e2e/` covering auth, landing, dashboard, and chat flows. The config (`playwright.config.ts`) reuses an existing dev server when running locally, and starts a fresh one in CI.
