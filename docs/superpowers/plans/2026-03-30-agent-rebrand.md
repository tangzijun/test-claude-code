# Agent Rebrand Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transform the product from "Skills" to "Agent" branding with pixel avatars, a card-based Agent Square homepage, and agent-scoped conversation spaces.

**Architecture:** Pure frontend rebrand — all database table names, API routes, and code variable names stay as `skill`. New `avatarId` and `jobTitle` columns added to `skills` table. The `/chat` page is restructured from a chat input into a card grid (Agent Square). Conversation pages get a left sidebar scoped to the current Agent.

**Tech Stack:** Next.js 16, Drizzle ORM (MySQL), React 19, Tailwind CSS v4, shadcn/ui

**Spec:** `docs/superpowers/specs/2026-03-30-agent-rebrand-design.md`

---

### Task 1: Database schema — add avatarId and jobTitle to skills

**Files:**
- Modify: `src/lib/db/schema.ts:72-93` (skills table definition)

- [ ] **Step 1: Add avatarId and jobTitle columns to skills table**

In `src/lib/db/schema.ts`, add two fields to the `skills` table after the `model` field:

```typescript
avatarId: varchar("avatar_id", { length: 50 }).default("pixel-general"),
jobTitle: varchar("job_title", { length: 100 }),
```

- [ ] **Step 2: Generate Drizzle migration**

Run: `bunx drizzle-kit generate`
Expected: New migration file created in `drizzle/migrations/`

- [ ] **Step 3: Apply migration**

Run: `bunx drizzle-kit push`
Expected: Database schema updated

- [ ] **Step 4: Commit**

```bash
git add src/lib/db/schema.ts drizzle/migrations/
git commit -m "feat: add avatarId and jobTitle columns to skills table"
```

---

### Task 2: Avatar system — config, assets, and utility component

**Files:**
- Create: `src/lib/avatars.ts`
- Create: `src/components/ui/agent-avatar.tsx`
- Create: `public/avatars/` (16 placeholder PNG files)

- [ ] **Step 1: Create avatar config with mapping**

Create `src/lib/avatars.ts`:

```typescript
export const AVATARS = [
  { id: "pixel-developer", label: "开发工程师", color: "#3B82F6" },
  { id: "pixel-designer", label: "UI/UX 设计师", color: "#EC4899" },
  { id: "pixel-marketer", label: "营销专员", color: "#F97316" },
  { id: "pixel-writer", label: "文案/写作", color: "#8B5CF6" },
  { id: "pixel-analyst", label: "数据分析师", color: "#06B6D4" },
  { id: "pixel-support", label: "客服专员", color: "#10B981" },
  { id: "pixel-ops", label: "运营专员", color: "#F59E0B" },
  { id: "pixel-finance", label: "财务会计", color: "#6366F1" },
  { id: "pixel-legal", label: "法务顾问", color: "#78716C" },
  { id: "pixel-hr", label: "人力资源", color: "#14B8A6" },
  { id: "pixel-product", label: "产品经理", color: "#A855F7" },
  { id: "pixel-translator", label: "翻译专员", color: "#2563EB" },
  { id: "pixel-researcher", label: "研究员", color: "#059669" },
  { id: "pixel-sales", label: "销售顾问", color: "#DC2626" },
  { id: "pixel-teacher", label: "培训导师", color: "#D946EF" },
  { id: "pixel-general", label: "通用助手", color: "#6B7280" },
] as const;

export type AvatarId = (typeof AVATARS)[number]["id"];

export function getAvatarUrl(avatarId: string | null | undefined): string {
  const id = avatarId && AVATARS.some((a) => a.id === avatarId) ? avatarId : "pixel-general";
  return `/avatars/${id}.png`;
}

export function getAvatarById(avatarId: string | null | undefined) {
  return AVATARS.find((a) => a.id === avatarId) ?? AVATARS[AVATARS.length - 1];
}
```

- [ ] **Step 2: Create AgentAvatar component**

Create `src/components/ui/agent-avatar.tsx`:

```tsx
import Image from "next/image";
import { getAvatarUrl } from "@/lib/avatars";
import { cn } from "@/lib/utils";

interface AgentAvatarProps {
  avatarId: string | null | undefined;
  size?: number;
  className?: string;
}

export function AgentAvatar({ avatarId, size = 40, className }: AgentAvatarProps) {
  return (
    <Image
      src={getAvatarUrl(avatarId)}
      alt="Agent"
      width={size}
      height={size}
      className={cn("rounded-lg", className)}
      style={{ imageRendering: "pixelated" }}
    />
  );
}
```

- [ ] **Step 3: Generate 16 pixel avatar images**

Use the image generation tool to create 16 pixel art avatars (64x64, transparent background, distinctive profession-themed characters). Save them to `public/avatars/pixel-{id}.png`.

For now, create simple colored SVG placeholders so development can proceed:

Create a script or manually place 16 files in `public/avatars/`:
- `pixel-developer.png`
- `pixel-designer.png`
- `pixel-marketer.png`
- `pixel-writer.png`
- `pixel-analyst.png`
- `pixel-support.png`
- `pixel-ops.png`
- `pixel-finance.png`
- `pixel-legal.png`
- `pixel-hr.png`
- `pixel-product.png`
- `pixel-translator.png`
- `pixel-researcher.png`
- `pixel-sales.png`
- `pixel-teacher.png`
- `pixel-general.png`

- [ ] **Step 4: Commit**

```bash
git add src/lib/avatars.ts src/components/ui/agent-avatar.tsx public/avatars/
git commit -m "feat: add avatar config, AgentAvatar component, and placeholder images"
```

---

### Task 3: API updates — support avatarId and jobTitle in skills CRUD

**Files:**
- Modify: `src/app/api/skills/route.ts:49-57` (POST insert)
- Modify: `src/app/api/skills/[id]/route.ts:122-128` (PUT structured update)
- Modify: `src/app/api/skills/list/route.ts:15-21` (GET select fields)
- Modify: `src/app/api/skills/console/route.ts:14-22` (GET select fields)

- [ ] **Step 1: Update POST /api/skills to accept avatarId and jobTitle**

In `src/app/api/skills/route.ts`, add to the destructured `body` (line ~35):
```typescript
const { name, description, systemPrompt, category, avatarId, jobTitle } = body;
```

Add to the `db.insert(skills).values(...)` call (line ~50):
```typescript
avatarId: body.avatarId || undefined,
jobTitle: body.jobTitle || undefined,
```

- [ ] **Step 2: Update PUT /api/skills/[id] to accept avatarId and jobTitle**

In `src/app/api/skills/[id]/route.ts`, add to the destructured `body` (line ~63):
```typescript
const { name, description, systemPrompt, rawSkillMd, enabled, category, avatarId, jobTitle } = body;
```

Add to `structuredUpdate` object (line ~122):
```typescript
if (avatarId !== undefined) structuredUpdate.avatarId = avatarId || null;
if (jobTitle !== undefined) structuredUpdate.jobTitle = jobTitle || null;
```

- [ ] **Step 3: Update GET /api/skills/list to include avatarId and jobTitle**

In `src/app/api/skills/list/route.ts`, add to both select objects:
```typescript
avatarId: skills.avatarId,
jobTitle: skills.jobTitle,
```

Add the same two fields to the `teamSkills` select as well.

- [ ] **Step 4: Update GET /api/skills/console to include avatarId and jobTitle**

In `src/app/api/skills/console/route.ts`, add to the select:
```typescript
avatarId: skills.avatarId,
jobTitle: skills.jobTitle,
```

- [ ] **Step 5: Verify build compiles**

Run: `bun run build`
Expected: No type errors related to new fields

- [ ] **Step 6: Commit**

```bash
git add src/app/api/skills/
git commit -m "feat: support avatarId and jobTitle in skills API endpoints"
```

---

### Task 4: Update hook types — extend ChatSkill and ConsoleSkill

**Files:**
- Modify: `src/hooks/use-skills.ts:6-25`

- [ ] **Step 1: Add avatarId and jobTitle to both types**

In `src/hooks/use-skills.ts`, update `ConsoleSkill`:
```typescript
export interface ConsoleSkill {
  id: string;
  name: string;
  category: string | null;
  description: string | null;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
  docCount: number;
  versionCount: number;
  avatarId: string | null;
  jobTitle: string | null;
}
```

Update `ChatSkill`:
```typescript
export interface ChatSkill {
  id: string;
  name: string;
  category: string | null;
  description: string | null;
  teamId?: string | null;
  teamName?: string | null;
  avatarId?: string | null;
  jobTitle?: string | null;
}
```

- [ ] **Step 2: Commit**

```bash
git add src/hooks/use-skills.ts
git commit -m "feat: add avatarId and jobTitle to skill type interfaces"
```

---

### Task 5: Global metadata and layout text

**Files:**
- Modify: `src/app/layout.tsx:17-21`

- [ ] **Step 1: Update metadata**

Change title and description in `src/app/layout.tsx`:
```typescript
export const metadata: Metadata = {
  title: "数字分身 — 企业 Agent 平台",
  description:
    "数字分身，企业 Agent 平台。创建专属 Agent，赋予 AI 专业知识和人设，让 AI 像同事一样为你工作。",
};
```

- [ ] **Step 2: Commit**

```bash
git add src/app/layout.tsx
git commit -m "feat: update global metadata to Agent branding"
```

---

### Task 6: Landing page — rewrite to Agent branding

**Files:**
- Modify: `src/app/page.tsx` (full rewrite of text content)

- [ ] **Step 1: Update header brand and CTA**

In `src/app/page.tsx`:
- Keep structure, change button text: "企业注册" → "免费开始"

- [ ] **Step 2: Update Hero section**

Replace badge, title, and subtitle (lines ~42-55):
- Badge: "为企业团队打造的 AI 平台" → "企业级 Agent 平台"
- Title: "让每个员工都有自己的 AI 助手" → "让 AI 像同事一样为你工作"
- Subtitle text about skills → "创建专属 Agent，赋予 AI 专业知识和人设，成为你的智能协作伙伴。团队共享、权限管控、用量追踪，一站式管理。"

- [ ] **Step 3: Update three feature cards**

Replace feature card content (lines ~62-103):
1. "自定义技能" → "自定义 Agent" + "设定人设指令与专业知识，打造专属 AI 同事。支持版本管理和一键发布。"
2. "企业知识库" → "知识库驱动" + "上传文档资料，让 Agent 基于你的业务知识回答。更精准，减少幻觉。"
3. "多模型支持" → keep title, update description: "接入 Claude、GPT-4o 等主流模型，按场景为 Agent 选择最合适的方案。"

- [ ] **Step 4: Commit**

```bash
git add src/app/page.tsx
git commit -m "feat: rewrite landing page with Agent branding"
```

---

### Task 7: Agent Square — rewrite /chat page as card grid

This is the largest task. The current `/chat` page has a chat input + skill tag grid. Replace with an Agent card grid.

**Files:**
- Modify: `src/app/chat/page.tsx` (major rewrite)

- [ ] **Step 1: Replace the welcome section and chat input with Agent card grid**

Rewrite `src/app/chat/page.tsx`. Keep `useChatSkills` for data, remove `ChatInputCard` and related state (`input`, `model`, `creating`, `attachedFiles`, `handleSubmit`, `handleFilesAdd`). The new page structure:

```tsx
"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useSession } from "@/lib/auth-client";
import { AuthButton } from "@/components/auth/auth-button";
import { useChatSkills, type ChatSkill } from "@/hooks/use-skills";
import { AgentAvatar } from "@/components/ui/agent-avatar";

export default function ChatPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const user = session?.user ?? null;
  const { data: skills = [] } = useChatSkills();
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const handleAgentClick = async (skill: ChatSkill) => {
    // Check if there's a recent conversation with this agent
    try {
      const res = await fetch(`/api/conversations?skillId=${skill.id}&limit=1`);
      if (res.ok) {
        const conversations = await res.json();
        if (conversations.length > 0) {
          router.push(`/chat/${conversations[0].id}`);
          return;
        }
      }
    } catch {}
    // No existing conversation — create new one
    try {
      const res = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ skillId: skill.id }),
      });
      if (!res.ok) throw new Error();
      const conversation = await res.json();
      router.push(`/chat/${conversation.id}`);
    } catch {}
  };

  // Filter and group skills
  const filtered = skills.filter((s) => {
    if (activeCategory && s.category !== activeCategory) return false;
    if (search && !s.name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const categories = [...new Set(skills.map((s) => s.category).filter(Boolean) as string[])];

  const groups: { key: string; label: string; skills: ChatSkill[] }[] = [];
  const personal: ChatSkill[] = [];
  const teamMap = new Map<string, { name: string; skills: ChatSkill[] }>();
  for (const skill of filtered) {
    if (skill.teamId && skill.teamName) {
      let group = teamMap.get(skill.teamId);
      if (!group) { group = { name: skill.teamName, skills: [] }; teamMap.set(skill.teamId, group); }
      group.skills.push(skill);
    } else {
      personal.push(skill);
    }
  }
  if (personal.length > 0) groups.push({ key: "personal", label: "个人 Agent", skills: personal });
  for (const [teamId, group] of teamMap) {
    groups.push({ key: teamId, label: group.name, skills: group.skills });
  }

  return (
    <div className="flex h-screen flex-col bg-gray-50">
      {/* Top bar */}
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-200 bg-white px-6 py-3">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-600">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
            </svg>
          </div>
          <span className="text-base font-semibold text-gray-900">数字分身</span>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.push("/console")}
            className="text-xs text-gray-500 hover:text-gray-700 transition-colors"
          >
            控制台
          </button>
          {user && <AuthButton user={user} />}
        </div>
      </header>

      {/* Search + Create */}
      <div className="mx-auto w-full max-w-5xl px-6 pt-8 pb-4">
        <div className="flex items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <svg className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <circle cx="11" cy="11" r="8" strokeWidth="2" />
              <path d="m21 21-4.3-4.3" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <input
              type="text"
              placeholder="搜索 Agent..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-gray-200 bg-white py-2 pl-10 pr-4 text-sm text-gray-700 placeholder:text-gray-400 focus:border-blue-300 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>
          <button
            type="button"
            onClick={() => router.push("/console/skills/new")}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors"
          >
            创建 Agent
          </button>
        </div>

        {/* Category tabs */}
        {categories.length > 0 && (
          <div className="flex flex-wrap gap-4 mt-6">
            <button
              type="button"
              onClick={() => setActiveCategory(null)}
              className={`pb-1 text-sm font-medium transition-colors border-b-2 ${
                activeCategory === null
                  ? "border-blue-500 text-gray-700"
                  : "border-transparent text-gray-400 hover:text-gray-600"
              }`}
            >
              全部
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(activeCategory === cat ? null : cat)}
                className={`pb-1 text-sm font-medium transition-colors border-b-2 ${
                  activeCategory === cat
                    ? "border-blue-500 text-gray-700"
                    : "border-transparent text-gray-400 hover:text-gray-600"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Agent cards */}
      <div className="flex-1 overflow-y-auto px-6 pb-8">
        <div className="mx-auto max-w-5xl">
          {skills.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <p className="text-gray-400 mb-2">还没有 Agent</p>
              <button
                type="button"
                onClick={() => router.push("/console/skills/new")}
                className="text-blue-500 hover:underline text-sm"
              >
                创建第一个 Agent
              </button>
            </div>
          ) : groups.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-8">没有匹配的 Agent</p>
          ) : (
            groups.map((group) => (
              <div key={group.key} className="mb-8">
                <h2 className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-3">
                  {group.label}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {group.skills.map((skill) => (
                    <button
                      key={skill.id}
                      type="button"
                      onClick={() => handleAgentClick(skill)}
                      className="flex flex-col items-start gap-3 rounded-xl bg-white border border-gray-200 p-4 text-left shadow-sm transition-all hover:shadow-md hover:border-gray-300"
                    >
                      <div className="flex items-center gap-3 w-full">
                        <AgentAvatar avatarId={skill.avatarId} size={40} />
                        <div className="min-w-0 flex-1">
                          <div className="font-medium text-gray-800 text-sm truncate">{skill.name}</div>
                          {skill.jobTitle && (
                            <div className="text-xs text-gray-400 truncate">{skill.jobTitle}</div>
                          )}
                        </div>
                      </div>
                      {skill.description && (
                        <p className="text-xs text-gray-500 line-clamp-2">{skill.description}</p>
                      )}
                      <div className="flex items-center gap-2 mt-auto">
                        {skill.teamName && (
                          <span className="text-[11px] text-gray-400 bg-gray-50 rounded px-1.5 py-0.5">{skill.teamName}</span>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Update /api/conversations GET to support skillId filter**

In `src/app/api/conversations/route.ts`, update GET to accept optional `skillId` query param:

```typescript
export async function GET(req: Request) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const skillId = searchParams.get("skillId");
  const limit = searchParams.get("limit");

  const conditions = [eq(conversations.userId, user.id)];
  if (skillId) conditions.push(eq(conversations.skillId, skillId));

  let query = db
    .select({
      id: conversations.id,
      title: conversations.title,
      skillId: conversations.skillId,
      skillName: skills.name,
      updatedAt: conversations.updatedAt,
    })
    .from(conversations)
    .leftJoin(skills, eq(conversations.skillId, skills.id))
    .where(and(...conditions))
    .orderBy(desc(conversations.updatedAt));

  if (limit) query = query.limit(Number(limit));

  const result = await query;
  return NextResponse.json(result);
}
```

- [ ] **Step 3: Verify page renders**

Run: `bun dev`
Navigate to `/chat` — should show Agent card grid instead of the old chat input.

- [ ] **Step 4: Commit**

```bash
git add src/app/chat/page.tsx src/app/api/conversations/route.ts
git commit -m "feat: replace /chat with Agent Square card grid"
```

---

### Task 8: Agent conversation space — left sidebar scoped to Agent

**Files:**
- Modify: `src/app/chat/[conversationId]/page.tsx`
- Modify: `src/components/chat/conversation-view.tsx`
- Create or Modify: `src/components/chat/agent-sidebar.tsx` (new component based on existing chat-sidebar.tsx)

- [ ] **Step 1: Create AgentSidebar component**

Create `src/components/chat/agent-sidebar.tsx` — a left sidebar showing the current Agent's info and conversation list. Based on existing `chat-sidebar.tsx` pattern:

```tsx
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { AgentAvatar } from "@/components/ui/agent-avatar";
import { ScrollArea } from "@/components/ui/scroll-area";

interface Conversation {
  id: string;
  title: string | null;
  updatedAt: string;
}

interface AgentSidebarProps {
  agent: {
    id: string;
    name: string;
    avatarId: string | null;
    jobTitle: string | null;
  } | null;
}

function groupByDate(conversations: Conversation[]) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const weekAgo = new Date(today);
  weekAgo.setDate(weekAgo.getDate() - 7);

  const groups: { label: string; items: Conversation[] }[] = [];
  const todayItems: Conversation[] = [];
  const yesterdayItems: Conversation[] = [];
  const weekItems: Conversation[] = [];
  const olderItems: Conversation[] = [];

  for (const conv of conversations) {
    const date = new Date(conv.updatedAt);
    if (date >= today) todayItems.push(conv);
    else if (date >= yesterday) yesterdayItems.push(conv);
    else if (date >= weekAgo) weekItems.push(conv);
    else olderItems.push(conv);
  }

  if (todayItems.length) groups.push({ label: "今天", items: todayItems });
  if (yesterdayItems.length) groups.push({ label: "昨天", items: yesterdayItems });
  if (weekItems.length) groups.push({ label: "过去一周", items: weekItems });
  if (olderItems.length) groups.push({ label: "更早", items: olderItems });

  return groups;
}

export function AgentSidebar({ agent }: AgentSidebarProps) {
  const pathname = usePathname();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!agent) return;
    setLoading(true);
    fetch(`/api/conversations?skillId=${agent.id}`)
      .then((res) => res.json())
      .then((data) => setConversations(data))
      .finally(() => setLoading(false));
  }, [agent]);

  if (!agent) return null;

  const groups = groupByDate(conversations);

  return (
    <aside className="hidden w-72 shrink-0 border-r border-gray-200 bg-white md:flex md:flex-col">
      {/* Agent info */}
      <div className="flex items-center gap-3 border-b border-gray-100 px-4 py-4">
        <AgentAvatar avatarId={agent.avatarId} size={40} />
        <div className="min-w-0">
          <div className="text-sm font-medium text-gray-800 truncate">{agent.name}</div>
          {agent.jobTitle && (
            <div className="text-xs text-gray-400 truncate">{agent.jobTitle}</div>
          )}
        </div>
      </div>

      {/* New conversation */}
      <div className="px-3 py-3">
        <Link
          href={`/chat?newAgent=${agent.id}`}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path d="M12 5v14m-7-7h14" strokeWidth="2" strokeLinecap="round" />
          </svg>
          新建对话
        </Link>
      </div>

      {/* Conversation list */}
      <ScrollArea className="flex-1">
        <div className="px-2 pb-4">
          {loading && (
            <p className="px-2 py-8 text-center text-sm text-gray-400">加载中…</p>
          )}
          {!loading && groups.length === 0 && (
            <p className="px-2 py-8 text-center text-sm text-gray-400">暂无对话记录</p>
          )}
          {!loading &&
            groups.map((group) => (
              <div key={group.label} className="mb-3">
                <p className="px-2 py-1 text-xs font-medium text-gray-400">{group.label}</p>
                {group.items.map((conv) => (
                  <Link
                    key={conv.id}
                    href={`/chat/${conv.id}`}
                    className={cn(
                      "block w-full rounded-lg px-2 py-1.5 text-left text-sm transition-colors hover:bg-gray-100",
                      pathname === `/chat/${conv.id}`
                        ? "bg-gray-100 font-medium text-gray-800"
                        : "text-gray-600"
                    )}
                  >
                    <p className="truncate">{conv.title || "未命名"}</p>
                  </Link>
                ))}
              </div>
            ))}
        </div>
      </ScrollArea>

      {/* Back to square */}
      <div className="border-t border-gray-100 px-3 py-3">
        <Link
          href="/chat"
          className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 transition-colors"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path d="M15 18l-6-6 6-6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          返回 Agent 广场
        </Link>
      </div>
    </aside>
  );
}
```

- [ ] **Step 2: Update conversation page to pass agent data and render sidebar**

In `src/app/chat/[conversationId]/page.tsx`, load full skill (including avatarId, jobTitle) and pass to `ConversationView`:

Change the skill loading (line ~35-41) to select more fields:
```typescript
const skill = conversation.skillId
  ? await db
      .select({
        id: skills.id,
        name: skills.name,
        avatarId: skills.avatarId,
        jobTitle: skills.jobTitle,
      })
      .from(skills)
      .where(eq(skills.id, conversation.skillId))
      .then((rows) => rows[0] ?? null)
  : null;
```

Update the `ConversationView` props to pass full skill:
```typescript
skill={skill}
```

- [ ] **Step 3: Update ConversationView to include AgentSidebar**

In `src/components/chat/conversation-view.tsx`:

1. Update the `skill` prop type:
```typescript
skill: { id: string; name: string; avatarId: string | null; jobTitle: string | null } | null;
```

2. Import `AgentSidebar`:
```typescript
import { AgentSidebar } from "./agent-sidebar";
```

3. Wrap the existing content with a flex container and add the sidebar:
Change the outer return from:
```tsx
<div className="relative flex h-dvh flex-col overflow-hidden">
```
to:
```tsx
<div className="flex h-dvh overflow-hidden">
  <AgentSidebar agent={skill} />
  <div className="relative flex flex-1 flex-col overflow-hidden">
```
And close the extra `</div>` at the end.

4. Update the top bar "返回" link to point to `/chat` with text "Agent 广场".

- [ ] **Step 4: Verify conversation page**

Run: `bun dev`
Navigate to a conversation — should show AgentSidebar on the left.

- [ ] **Step 5: Commit**

```bash
git add src/components/chat/agent-sidebar.tsx src/app/chat/\[conversationId\]/page.tsx src/components/chat/conversation-view.tsx
git commit -m "feat: add AgentSidebar to conversation page with agent-scoped history"
```

---

### Task 9: Console pages — text replacement and form additions

**Files:**
- Modify: `src/app/console/page.tsx`
- Modify: `src/components/layout/sidebar.tsx`
- Modify: `src/components/skills/skill-form.tsx`
- Modify: `src/app/console/skills/new/page.tsx`

- [ ] **Step 1: Update console page titles**

In `src/app/console/page.tsx`:
- Line 44: "我的技能" → "我的 Agent"
- Line 46: "创建和管理你的自定义 AI 技能" → "创建和管理你的专属 Agent"
- Line 50: "创建技能" → "创建 Agent"

- [ ] **Step 2: Update sidebar nav labels**

In `src/components/layout/sidebar.tsx`:
- Line 26: `label: "我的技能"` → `label: "我的 Agent"`
- Line 39: `label: "技能"` → `label: "Agent"` (admin section)

- [ ] **Step 3: Add avatar picker and job title to SkillForm**

In `src/components/skills/skill-form.tsx`:

1. Import avatar components:
```typescript
import { AVATARS, type AvatarId } from "@/lib/avatars";
import { AgentAvatar } from "@/components/ui/agent-avatar";
```

2. Add `avatarId` and `jobTitle` to `initialData` type and state:
```typescript
// In the interface, add:
avatarId?: string | null;
jobTitle?: string | null;

// Add state:
const [avatarId, setAvatarId] = useState<string>(initialData?.avatarId || "pixel-general");
const [jobTitle, setJobTitle] = useState(initialData?.jobTitle || "");
```

3. Add avatar picker UI and job title input to the structured form (before the "名称" field):

Avatar picker: a grid of small avatar thumbnails, click to select.
Job title: standard text input.

4. Include `avatarId` and `jobTitle` in the `body` object for both raw and structured modes.

5. Update card title: "编辑技能" → "编辑 Agent", "创建新技能" → "创建 Agent"

6. Update form labels: "系统提示词" → "人设指令"

7. Update toast messages: "技能已更新" → "Agent 已更新", "技能已创建" → "Agent 已创建", "保存技能失败" → "保存失败"

8. Submit button text: "创建技能" → "创建 Agent"

- [ ] **Step 4: Update console/skills/new page text**

In `src/app/console/skills/new/page.tsx`:
- No structural changes needed, text comes from SkillForm

- [ ] **Step 5: Commit**

```bash
git add src/app/console/page.tsx src/components/layout/sidebar.tsx src/components/skills/skill-form.tsx
git commit -m "feat: update console pages with Agent branding and avatar picker"
```

---

### Task 10: Chat components — Agent avatar in message bubbles

**Files:**
- Modify: `src/components/chat/message-bubble.tsx`
- Modify: `src/components/chat/chat-interface.tsx`

- [ ] **Step 1: Add avatarId prop to MessageBubble for assistant messages**

In `src/components/chat/message-bubble.tsx`:

1. Add `avatarId` to `MessageBubbleProps`:
```typescript
interface MessageBubbleProps {
  role: "user" | "assistant";
  content: string;
  attachments?: MessageAttachment[];
  avatarId?: string | null;
}
```

2. Import and use `AgentAvatar`:
```typescript
import { AgentAvatar } from "@/components/ui/agent-avatar";
```

3. For assistant messages, add avatar before the content:
```tsx
// In the assistant branch (line ~232), wrap with flex:
<div className="group relative min-w-0 w-full flex gap-3">
  <AgentAvatar avatarId={avatarId} size={32} className="shrink-0 mt-1" />
  <div className="min-w-0 flex-1">
    {/* existing markdown content and action buttons */}
  </div>
</div>
```

- [ ] **Step 2: Pass avatarId through ChatInterface**

In `src/components/chat/chat-interface.tsx`, accept `avatarId` prop and pass it to `MessageBubble`. Find where `MessageBubble` is rendered and add the prop:
```tsx
<MessageBubble ... avatarId={avatarId} />
```

Update `ConversationView` to pass `skill?.avatarId` to `ChatInterface`.

- [ ] **Step 3: Update "由数字分身生成" footer in share/export**

In `src/components/chat/conversation-view.tsx`, the export footer text "由数字分身生成" can stay as-is (brand name unchanged).

- [ ] **Step 4: Commit**

```bash
git add src/components/chat/message-bubble.tsx src/components/chat/chat-interface.tsx src/components/chat/conversation-view.tsx
git commit -m "feat: show Agent pixel avatar in assistant message bubbles"
```

---

### Task 11: Remaining text replacements across the app

**Files:**
- Various files with "技能" text that need updating

- [ ] **Step 1: Search and replace remaining "技能" references in user-facing text**

Use search to find all remaining Chinese text "技能" in the codebase and update to "Agent":

Key locations:
- `src/components/chat/conversation-history-sidebar.tsx` line 113: `{conv.skillName}` → display as Agent name (field name stays)
- `src/components/skills/skills-list.tsx` — card and list text
- `src/app/console/skills/[id]/page.tsx` — page title
- `src/components/chat/chat-input-card.tsx` — any "技能" text
- Team skill pages under `src/app/console/teams/`

Replace each occurrence of user-visible "技能" with "Agent", "修改技能" with "修改 Agent", etc.

Do NOT change:
- Code variable names
- API error messages (keep English as-is)
- Database field names
- Import statements

- [ ] **Step 2: Verify build**

Run: `bun run build`
Expected: Clean build, no errors

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "feat: complete Agent terminology replacement across all pages"
```

---

### Task 12: Final verification

- [ ] **Step 1: Run linter**

Run: `bun run lint`
Expected: No new lint errors

- [ ] **Step 2: Manual smoke test**

Check each major page:
1. `/` — Landing page shows Agent branding
2. `/chat` — Agent Square with card grid
3. `/chat/[id]` — AgentSidebar + avatar in messages
4. `/console` — "我的 Agent" title
5. `/console/skills/new` — Avatar picker + job title input
6. `/console/skills/[id]` — Editing shows avatar picker

- [ ] **Step 3: Final commit if any fixes needed**

```bash
git add -A
git commit -m "fix: polish Agent rebrand based on smoke testing"
```
