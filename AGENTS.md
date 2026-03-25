# AGENTS.md

# Skills平台

## 项目概述
企聊聊 — 组织AI提效平台。用户创建和管理自己的技能，与大模型对话时可选择技能来提升工作效率。

## 三层业务模型
- **组织 (orgs)** — 最顶层，对应物理表 `invite_codes` / `user_invite_bindings`。用户通过邀请码绑定到组织，套餐和余额挂在组织层。
- **团队 (teams)** — 中间层，对应物理表 `organizations` / `organization_members`。团队属于组织下，成员可共享技能和MCP服务器。
- **用户 (users)** — 最底层，属于一个组织，可加入多个团队。

## 界面介绍
1. 首页：大模型对话窗口 + 技能列表
2. 对话：大模型的对话界面，支持多技能按需加载
3. 控制台
    1. 技能：可以增删改查自己的技能
    2. 团队：创建/管理团队，邀请成员协作
    3. 设置：个人信息和组织绑定信息

## 核心业务逻辑
1. 用户可以创建标准的技能
2. 大模型对话支持按需加载多个技能（参考Codex skills官方标准）
3. 团队成员可共享团队技能和MCP服务器

## 技术栈
1. 使用vercel ai sdk进行大模型管理
2. 使用nextjs + tailwindcss
3. 日期库使用date-fns
4. auth库使用better-auth

## 关键技术
1. 在vercel ai sdk的基础上实现Codex skills标准

## Commands
```bash
bun dev              # Start development server (port 3008)
bun run build        # Production build
bun run lint         # Run ESLint
bun run test:e2e     # Run Playwright e2e tests (headless)
bun run test:e2e:ui  # Run Playwright in interactive UI mode
```

To run a single Playwright test file:
```bash
bunx playwright test e2e/auth.spec.ts
```

Database migrations are managed via Drizzle Kit with `drizzle.config.ts` pointing to `./drizzle/migrations`.

## Working Notes

- 纯样式微调默认不要跑 `bun run build`。优先做最小相关验证，例如组件测试、页面测试，或直接人工检查。
- 只有在样式调整同时改动了 JSX 结构、条件分支、类型、数据流，或用户明确要求时，再补跑 `bun run build`。

Important: `bunx drizzle-kit migrate` does not automatically load `.env.development` or `.env.production` in this repo. If `DATABASE_URL` is not already exported in the shell, Drizzle will fail with `Invalid URL`. Run migrations like this:

```bash
export DATABASE_URL='mysql://...'
bunx drizzle-kit migrate
```

## Architecture

This is a Next.js 16 App Router application for creating and chatting with custom AI "skills" — user-defined AI personas with system prompts, model selection, and document-based knowledge bases.

### Tech Stack
- **Runtime**: Bun, Next.js 16 (React 19), TypeScript strict
- **Database**: MySQL 8 (self-hosted) + Drizzle ORM (`src/lib/db/`)
- **Auth**: better-auth (phone SMS via Aliyun, WeChat OAuth via genericOAuth plugin)
- **AI**: Vercel AI SDK (`ai`, `@ai-sdk/gateway`) with streaming via `streamText()`
- **UI**: shadcn/ui (New York style) + Tailwind CSS v4 + Radix UI primitives

### Data Model (`src/lib/db/schema.ts`)

**命名约定**: TypeScript 导出名使用业务术语（teams, orgs），物理表名保持不变（organizations, invite_codes），通过 Drizzle column mapping 映射。

- **组织层**: `orgs` (物理表 invite_codes) + `orgMembers` (物理表 user_invite_bindings)
- **团队层**: `teams` (物理表 organizations) + `teamMembers` (物理表 organization_members)
- **核心表**: `user` → `skills` → `skill_documents` and `conversations` → `messages`
- **多技能对话**: `conversation_skills` (join table)
- **Auth 表**: `session`, `account`, `verification` (managed by better-auth)
- **管理**: `admins` (权限: canManageOrgs, canManageTeams, canManageUsers, canManageSkills, etc.)

### Key Data Flows

**Chat**: User selects one or more skills → conversation is created with `conversation_skills` entries → messages sent to `/api/chat` → API verifies ownership, builds combined system prompt from all selected skills, streams response via AI SDK, auto-saves messages, auto-generates title on first message.

**Skill management**: CRUD at `/api/skills/` and `/api/skills/[id]`. Document uploads go to `/api/documents/upload`, content is extracted and stored in `skill_documents.content` for context injection.

### Route Structure
- `/` — Landing page (public, redirects to `/chat` if logged in)
- `/auth/login` — Phone SMS + WeChat login
- `/api/auth/[...all]` — better-auth API handler (all auth endpoints)
- `/console` — 我的技能列表; `/console/skills/new` and `/console/skills/[id]` for CRUD
- `/console/teams` — 我的团队; `/console/teams/[id]` — 团队详情/成员/技能
- `/console/settings` — 个人设置 + 组织绑定信息
- `/console/org-management` — 管理后台: 组织管理
- `/console/team-management` — 管理后台: 团队管理
- `/chat` — Multi-skill selection + new chat; `/chat/[conversationId]` — conversation UI with sidebar
- `/api/chat` — Streaming chat (POST, supports `skillIds` array)
- `/api/conversations` — Create/list conversations (supports `skillIds` array)
- `/api/teams/` — 团队 CRUD; `/api/orgs/` — 组织管理
- `/api/skills/`, `/api/skills/list`, `/api/skills/[id]` — Skill CRUD
- `/api/documents/`, `/api/documents/[id]`, `/api/documents/upload` — Document management

Routes under `/console` and `/chat` are protected by `src/proxy.ts` middleware via better-auth session check.

### Auth Setup
- **Server config**: `src/lib/auth.ts` — better-auth instance with drizzleAdapter, phoneNumber plugin, genericOAuth (WeChat)
- **Client config**: `src/lib/auth-client.ts` — `createAuthClient` with phoneNumberClient + genericOAuthClient plugins
- **Server helper**: `src/lib/auth-server.ts` — `getUser()` / `getSession()` for Server Components and API routes
- **SMS service**: `src/lib/sms/aliyun.ts` — Aliyun SMS for OTP delivery

### AI Gateway
`src/lib/ai/gateway.ts` exports the Vercel AI Gateway instance. Model IDs are passed as strings (e.g. `"Codex-sonnet-4-5"`, `"gpt-4o"`) and resolved through the gateway.

### Path Aliases
`@/*` maps to `./src/*` (configured in `tsconfig.json`).

## Environment Variables
Required in `.env.local`:
- `DATABASE_URL` — MySQL connection string (e.g. `mysql://user:pass@host:3306/dbname`)
- `BETTER_AUTH_URL` — App URL (e.g. `http://localhost:3008`)
- `BETTER_AUTH_SECRET` — 32-character random secret for session signing
- `NEXT_PUBLIC_BETTER_AUTH_URL` — Public app URL (same as BETTER_AUTH_URL)
- `WECHAT_APP_ID` — WeChat Open Platform App ID
- `WECHAT_APP_SECRET` — WeChat Open Platform App Secret
- `ALIYUN_ACCESS_KEY_ID` — Aliyun RAM access key
- `ALIYUN_ACCESS_KEY_SECRET` — Aliyun RAM secret key
- `ALIYUN_SMS_SIGN_NAME` — Aliyun SMS sign name
- `ALIYUN_SMS_TEMPLATE_CODE` — Aliyun SMS template code

## Testing
Playwright tests live in `e2e/` covering auth, landing, console, and chat flows. The config (`playwright.config.ts`) reuses an existing dev server when running locally, and starts a fresh one in CI.
