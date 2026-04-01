# Enterprise Self-Registration Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Allow users to self-register enterprises, becoming the org owner with management capabilities, without admin intervention.

**Architecture:** Add `role` field to orgMembers and `industry`/`scale` to orgs. Extract shared `generateCode()` utility. Create two new auth pages (choose-org, register-org), one new API route (`/api/orgs/register`), a permission helper (`src/lib/org-auth.ts`), and extend existing API permissions for org owners. Update proxy.ts routing.

**Tech Stack:** Next.js 16 App Router, Drizzle ORM (MySQL), React 19, shadcn/ui, Tailwind CSS v4

**Spec:** `docs/superpowers/specs/2026-03-14-org-registration-design.md`

---

## File Structure

### New Files
| File | Responsibility |
|------|---------------|
| `src/lib/utils/invite-code.ts` | Shared `generateCode()` function |
| `src/lib/org-auth.ts` | Org-level permission helpers: `getOrgRole`, `requireOrgOwner`, `requireOrgOwnerOrAdmin` |
| `src/lib/constants/industries.ts` | Industry list constant |
| `src/app/api/orgs/register/route.ts` | `POST /api/orgs/register` — self-service org creation |
| `src/app/api/orgs/mine/route.ts` | `GET /api/orgs/mine` — current user's org + role |
| `src/app/api/orgs/[id]/members/route.ts` | `GET` members list, owner/admin only |
| `src/app/api/orgs/[id]/members/[userId]/route.ts` | `DELETE` remove member, owner/admin only |
| `src/app/auth/choose-org/page.tsx` | Choice page: join existing vs create new |
| `src/app/auth/register-org/page.tsx` | Org registration form |

### Modified Files
| File | Change |
|------|--------|
| `src/lib/db/schema.ts:303-329` | Add `industry`, `scale` to orgs; add `role` to orgMembers |
| `src/proxy.ts:90-196` | Add choose-org/register-org guards; change redirect target |
| `src/app/api/orgs/route.ts:7-14` | Remove `generateCode()`, import from shared util |
| `src/app/api/orgs/[id]/regenerate/route.ts:7-14` | Remove `generateCode()`, import from shared util |
| `src/app/api/orgs/[id]/route.ts:7-27` | Extend PUT to allow org owner (restrict maxUsers) |
| `src/app/api/orgs/[id]/regenerate/route.ts:16-34` | Extend POST to allow org owner |
| `src/app/api/orgs/bind/route.ts:60-64` | Add `role: 'member'` to insert |

---

## Chunk 1: Database Schema & Shared Utilities

### Task 1: Extract generateCode() to shared utility

**Files:**
- Create: `src/lib/utils/invite-code.ts`
- Modify: `src/app/api/orgs/route.ts:7-14`
- Modify: `src/app/api/orgs/[id]/regenerate/route.ts:7-14`

- [ ] **Step 1: Create shared utility**

```typescript
// src/lib/utils/invite-code.ts
export function generateCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 8; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}
```

- [ ] **Step 2: Update orgs/route.ts — remove local generateCode, import shared**

In `src/app/api/orgs/route.ts`, remove lines 7-14 (the `generateCode` function) and add import:

```typescript
import { generateCode } from "@/lib/utils/invite-code";
```

- [ ] **Step 3: Update regenerate/route.ts — remove local generateCode, import shared**

In `src/app/api/orgs/[id]/regenerate/route.ts`, remove lines 7-14 and add import:

```typescript
import { generateCode } from "@/lib/utils/invite-code";
```

- [ ] **Step 4: Verify build passes**

Run: `bun run build`
Expected: No errors

- [ ] **Step 5: Commit**

```bash
git add src/lib/utils/invite-code.ts src/app/api/orgs/route.ts src/app/api/orgs/\[id\]/regenerate/route.ts
git commit -m "refactor: extract generateCode() to shared utility"
```

---

### Task 2: Add industry/scale to orgs schema + role to orgMembers

**Files:**
- Modify: `src/lib/db/schema.ts:303-329`

- [ ] **Step 1: Add fields to orgs table**

In `src/lib/db/schema.ts`, inside the `orgs` table definition (after line 314, before the closing `});`), add:

```typescript
  industry: varchar("industry", { length: 100 }),
  scale: varchar("scale", { length: 20 }),
```

- [ ] **Step 2: Add role field to orgMembers table**

In `src/lib/db/schema.ts`, inside the `orgMembers` table definition (after line 328, before the closing `});`), add:

```typescript
  role: varchar("role", { length: 20 }).notNull().default("member"),
```

- [ ] **Step 3: Generate and apply migration**

Run: `bunx drizzle-kit generate`
Expected: New migration file created in `drizzle/migrations/`

Run: `bunx drizzle-kit push`
Expected: Schema changes applied to database

- [ ] **Step 4: Verify build passes**

Run: `bun run build`
Expected: No errors

- [ ] **Step 5: Commit**

```bash
git add src/lib/db/schema.ts drizzle/
git commit -m "feat: add industry/scale to orgs, role to orgMembers"
```

---

### Task 3: Create industry constants

**Files:**
- Create: `src/lib/constants/industries.ts`

- [ ] **Step 1: Create constants file**

```typescript
// src/lib/constants/industries.ts
export const INDUSTRIES = [
  "互联网/科技",
  "金融",
  "教育",
  "医疗健康",
  "制造业",
  "零售/电商",
  "房地产",
  "咨询/专业服务",
  "媒体/文娱",
  "政府/公共事业",
  "其他",
] as const;

export type Industry = (typeof INDUSTRIES)[number];

export const ORG_SCALES = ["1-10", "11-50", "51-200", "200+"] as const;

export type OrgScale = (typeof ORG_SCALES)[number];
```

- [ ] **Step 2: Commit**

```bash
git add src/lib/constants/industries.ts
git commit -m "feat: add industry and org scale constants"
```

---

### Task 4: Create org-auth permission helpers

**Files:**
- Create: `src/lib/org-auth.ts`

Reference: `src/lib/admin-auth.ts` for pattern — the new file handles org-level (not system-level) permission checks.

- [ ] **Step 1: Create org-auth.ts**

```typescript
// src/lib/org-auth.ts
import { eq, and } from "drizzle-orm";
import { db } from "@/lib/db";
import { orgMembers } from "@/lib/db/schema";
import { getUser } from "@/lib/auth-server";
import { requirePermission } from "@/lib/admin-auth";

export async function getOrgRole(
  userId: string,
  orgId: string
): Promise<"owner" | "member" | null> {
  const [record] = await db
    .select({ role: orgMembers.role })
    .from(orgMembers)
    .where(and(eq(orgMembers.userId, userId), eq(orgMembers.orgId, orgId)));

  if (!record) return null;
  return record.role as "owner" | "member";
}

export async function requireOrgOwner(
  userId: string,
  orgId: string
): Promise<void> {
  const role = await getOrgRole(userId, orgId);
  if (role !== "owner") {
    throw new Error("Forbidden: not org owner");
  }
}

/**
 * Check that the current user is either:
 * 1. A system admin with canManageOrgs permission, OR
 * 2. The owner of the specific org identified by orgId
 *
 * Returns the authenticated user, or null if unauthorized.
 */
export async function requireOrgOwnerOrAdmin(orgId: string) {
  // Try system admin first
  const admin = await requirePermission("canManageOrgs");
  if (admin) return { user: admin, isAdmin: true as const };

  // Try org owner
  const user = await getUser();
  if (!user) return null;

  const role = await getOrgRole(user.id, orgId);
  if (role !== "owner") return null;

  return { user, isAdmin: false as const };
}
```

- [ ] **Step 2: Verify build passes**

Run: `bun run build`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/lib/org-auth.ts
git commit -m "feat: add org-level permission helpers (getOrgRole, requireOrgOwnerOrAdmin)"
```

---

## Chunk 2: API Routes

### Task 5: Create POST /api/orgs/register

**Files:**
- Create: `src/app/api/orgs/register/route.ts`

- [ ] **Step 1: Create register route**

```typescript
// src/app/api/orgs/register/route.ts
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { orgs, orgMembers } from "@/lib/db/schema";
import { getUser } from "@/lib/auth-server";
import { generateCode } from "@/lib/utils/invite-code";
import { INDUSTRIES, ORG_SCALES } from "@/lib/constants/industries";

export async function POST(req: Request) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Check if already bound
  const [existing] = await db
    .select()
    .from(orgMembers)
    .where(eq(orgMembers.userId, user.id));

  if (existing) {
    return NextResponse.json(
      { error: "您已绑定企业，无法创建新企业" },
      { status: 400 }
    );
  }

  const { name, industry, scale } = await req.json();

  if (!name?.trim()) {
    return NextResponse.json(
      { error: "企业名称不能为空" },
      { status: 400 }
    );
  }

  if (!industry || !(INDUSTRIES as readonly string[]).includes(industry)) {
    return NextResponse.json(
      { error: "请选择有效的行业" },
      { status: 400 }
    );
  }

  if (!scale || !(ORG_SCALES as readonly string[]).includes(scale)) {
    return NextResponse.json(
      { error: "请选择企业规模" },
      { status: 400 }
    );
  }

  const code = generateCode();
  const orgId = crypto.randomUUID();

  await db.transaction(async (tx) => {
    await tx.insert(orgs).values({
      id: orgId,
      name: name.trim(),
      code,
      industry,
      scale,
      createdBy: user.id,
    });

    await tx.insert(orgMembers).values({
      userId: user.id,
      orgId,
      role: "owner",
    });
  });

  const [record] = await db
    .select()
    .from(orgs)
    .where(eq(orgs.id, orgId));

  return NextResponse.json(record);
}
```

- [ ] **Step 2: Verify build passes**

Run: `bun run build`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/app/api/orgs/register/route.ts
git commit -m "feat: add POST /api/orgs/register for self-service org creation"
```

---

### Task 6: Create GET /api/orgs/mine

**Files:**
- Create: `src/app/api/orgs/mine/route.ts`

- [ ] **Step 1: Create mine route**

```typescript
// src/app/api/orgs/mine/route.ts
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { orgs, orgMembers } from "@/lib/db/schema";
import { getUser } from "@/lib/auth-server";

export async function GET() {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [binding] = await db
    .select({
      orgId: orgMembers.orgId,
      role: orgMembers.role,
    })
    .from(orgMembers)
    .where(eq(orgMembers.userId, user.id));

  if (!binding) {
    return NextResponse.json(
      { error: "未绑定企业" },
      { status: 404 }
    );
  }

  const [org] = await db
    .select({
      id: orgs.id,
      name: orgs.name,
      code: orgs.code,
      industry: orgs.industry,
      scale: orgs.scale,
    })
    .from(orgs)
    .where(eq(orgs.id, binding.orgId));

  if (!org) {
    return NextResponse.json(
      { error: "企业不存在" },
      { status: 404 }
    );
  }

  return NextResponse.json({ org, role: binding.role });
}
```

- [ ] **Step 2: Commit**

```bash
git add src/app/api/orgs/mine/route.ts
git commit -m "feat: add GET /api/orgs/mine for current user's org info"
```

---

### Task 7: Create org members API routes

**Files:**
- Create: `src/app/api/orgs/[id]/members/route.ts`
- Create: `src/app/api/orgs/[id]/members/[userId]/route.ts`

- [ ] **Step 1: Create GET /api/orgs/[id]/members**

```typescript
// src/app/api/orgs/[id]/members/route.ts
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { orgMembers, user as userTable } from "@/lib/db/schema";
import { requireOrgOwnerOrAdmin } from "@/lib/org-auth";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: orgId } = await params;
  const auth = await requireOrgOwnerOrAdmin(orgId);
  if (!auth) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const members = await db
    .select({
      userId: orgMembers.userId,
      role: orgMembers.role,
      boundAt: orgMembers.boundAt,
      name: userTable.name,
      phoneNumber: userTable.phoneNumber,
    })
    .from(orgMembers)
    .leftJoin(userTable, eq(orgMembers.userId, userTable.id))
    .where(eq(orgMembers.orgId, orgId));

  return NextResponse.json({ members });
}
```

- [ ] **Step 2: Create DELETE /api/orgs/[id]/members/[userId]**

```typescript
// src/app/api/orgs/[id]/members/[userId]/route.ts
import { NextResponse } from "next/server";
import { eq, and } from "drizzle-orm";
import { db } from "@/lib/db";
import { orgMembers } from "@/lib/db/schema";
import { requireOrgOwnerOrAdmin } from "@/lib/org-auth";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string; userId: string }> }
) {
  const { id: orgId, userId: targetUserId } = await params;
  const auth = await requireOrgOwnerOrAdmin(orgId);
  if (!auth) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Cannot remove yourself if you're the owner
  if (auth.user.id === targetUserId) {
    return NextResponse.json(
      { error: "企业创建者不能移除自己" },
      { status: 400 }
    );
  }

  await db
    .delete(orgMembers)
    .where(
      and(eq(orgMembers.orgId, orgId), eq(orgMembers.userId, targetUserId))
    );

  return NextResponse.json({ success: true });
}
```

- [ ] **Step 3: Verify build passes**

Run: `bun run build`
Expected: No errors

- [ ] **Step 4: Commit**

```bash
git add src/app/api/orgs/\[id\]/members/
git commit -m "feat: add org members list and remove APIs"
```

---

### Task 8: Extend existing API permissions for org owner

**Files:**
- Modify: `src/app/api/orgs/[id]/route.ts:7-27`
- Modify: `src/app/api/orgs/[id]/regenerate/route.ts:16-34`
- Modify: `src/app/api/orgs/bind/route.ts:60-64`

- [ ] **Step 1: Update PUT /api/orgs/[id] — allow org owner (restrict maxUsers)**

Replace the entire PUT handler in `src/app/api/orgs/[id]/route.ts`:

```typescript
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { orgs } from "@/lib/db/schema";
import { requirePermission } from "@/lib/admin-auth";
import { requireOrgOwnerOrAdmin } from "@/lib/org-auth";

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const auth = await requireOrgOwnerOrAdmin(id);
  if (!auth) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { name, maxUsers, industry, scale } = await req.json();

  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (name != null) updates.name = name.trim();
  if (industry != null) updates.industry = industry;
  if (scale != null) updates.scale = scale;

  // Only system admins can change maxUsers
  if (maxUsers != null && auth.isAdmin) {
    updates.maxUsers = Number(maxUsers);
  }

  await db.update(orgs).set(updates).where(eq(orgs.id, id));

  const [record] = await db.select().from(orgs).where(eq(orgs.id, id));
  return NextResponse.json(record);
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requirePermission("canManageOrgs");
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  await db.delete(orgs).where(eq(orgs.id, id));

  return NextResponse.json({ success: true });
}
```

- [ ] **Step 2: Update POST /api/orgs/[id]/regenerate — allow org owner**

Replace the POST handler in `src/app/api/orgs/[id]/regenerate/route.ts`:

```typescript
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { orgs } from "@/lib/db/schema";
import { generateCode } from "@/lib/utils/invite-code";
import { requireOrgOwnerOrAdmin } from "@/lib/org-auth";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const auth = await requireOrgOwnerOrAdmin(id);
  if (!auth) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const newCode = generateCode();

  await db
    .update(orgs)
    .set({ code: newCode, updatedAt: new Date() })
    .where(eq(orgs.id, id));

  return NextResponse.json({ code: newCode });
}
```

- [ ] **Step 3: Update bind route — add role: 'member' to insert**

In `src/app/api/orgs/bind/route.ts`, update the insert at line 61-64 to include role:

```typescript
  // Create binding
  await db.insert(orgMembers).values({
    userId: user.id,
    orgId: org.id,
    role: "member",
  });
```

- [ ] **Step 4: Verify build passes**

Run: `bun run build`
Expected: No errors

- [ ] **Step 5: Commit**

```bash
git add src/app/api/orgs/\[id\]/route.ts src/app/api/orgs/\[id\]/regenerate/route.ts src/app/api/orgs/bind/route.ts
git commit -m "feat: extend org API permissions for org owner, add role to bind"
```

---

## Chunk 3: Proxy & Frontend Pages

### Task 9: Update proxy.ts routing

**Files:**
- Modify: `src/proxy.ts:90-196`

- [ ] **Step 1: Add choose-org and register-org route protection**

In `src/proxy.ts`, after the existing `/auth/bind-invite` block (line 123) and before the `/auth/complete-profile` block (line 125), add:

```typescript
  // Protect /auth/choose-org and /auth/register-org routes
  if (
    request.nextUrl.pathname.startsWith("/auth/choose-org") ||
    request.nextUrl.pathname.startsWith("/auth/register-org")
  ) {
    const session = await getSessionSafe(request.headers);

    if (!session) {
      const url = request.nextUrl.clone();
      const originalUrl = `${request.nextUrl.pathname}${request.nextUrl.search}`;
      url.pathname = "/auth/login";
      url.search = `?redirect=${encodeURIComponent(originalUrl)}`;
      return NextResponse.redirect(url);
    }

    if (!session.user.name) {
      const url = request.nextUrl.clone();
      const originalUrl = `${request.nextUrl.pathname}${request.nextUrl.search}`;
      url.pathname = "/auth/complete-profile";
      url.search = `?redirect=${encodeURIComponent(originalUrl)}`;
      return NextResponse.redirect(url);
    }

    // If already bound, redirect to chat
    try {
      const bound = await hasValidOrgBinding(session.user.id);
      if (bound) {
        const url = request.nextUrl.clone();
        url.pathname = "/chat";
        return NextResponse.redirect(url);
      }
    } catch (error) {
      console.error("[proxy] org check failed:", error);
    }

    return NextResponse.next();
  }
```

- [ ] **Step 2: Change unbound redirect target from bind-invite to choose-org**

In `src/proxy.ts` line 189, change:

```typescript
          url.pathname = "/auth/bind-invite";
```

to:

```typescript
          url.pathname = "/auth/choose-org";
```

- [ ] **Step 3: Verify build passes**

Run: `bun run build`
Expected: No errors

- [ ] **Step 4: Commit**

```bash
git add src/proxy.ts
git commit -m "feat: add proxy guards for choose-org/register-org, redirect unbound users to choose-org"
```

---

### Task 10: Create /auth/choose-org page

**Files:**
- Create: `src/app/auth/choose-org/page.tsx`

Reference: `src/app/auth/complete-profile/page.tsx` for centered card layout pattern.

- [ ] **Step 1: Create choose-org page**

```tsx
// src/app/auth/choose-org/page.tsx
"use client";

import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function ChooseOrgPage() {
  const router = useRouter();

  const handleSignOut = async () => {
    await authClient.signOut();
    router.push("/auth/login");
    router.refresh();
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50">
      <Card className="w-full max-w-lg">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-md bg-blue-600">
            <svg
              className="h-5 w-5 text-white"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
              />
            </svg>
          </div>
          <CardTitle className="text-2xl">欢迎加入数字分身</CardTitle>
          <CardDescription>请选择如何开始使用</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-4">
            <button
              onClick={() => router.push("/auth/bind-invite")}
              className="flex flex-col items-start gap-3 rounded-lg border p-5 text-left transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-md bg-blue-100 text-blue-600">
                <svg
                  className="h-5 w-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
                  />
                </svg>
              </div>
              <div>
                <div className="font-medium">加入已有企业</div>
                <div className="text-sm text-muted-foreground">
                  我有邀请码，加入同事所在的企业
                </div>
              </div>
            </button>

            <button
              onClick={() => router.push("/auth/register-org")}
              className="flex flex-col items-start gap-3 rounded-lg border p-5 text-left transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-md bg-orange-100 text-orange-600">
                <svg
                  className="h-5 w-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 4v16m8-8H4"
                  />
                </svg>
              </div>
              <div>
                <div className="font-medium">创建新企业</div>
                <div className="text-sm text-muted-foreground">
                  注册我的企业，邀请团队成员加入
                </div>
              </div>
            </button>
          </div>

          <div className="text-center">
            <Button variant="link" className="text-muted-foreground" onClick={handleSignOut}>
              退出登录
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
```

- [ ] **Step 2: Verify build passes**

Run: `bun run build`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/app/auth/choose-org/page.tsx
git commit -m "feat: add /auth/choose-org page — join existing or create new org"
```

---

### Task 11: Create /auth/register-org page

**Files:**
- Create: `src/app/auth/register-org/page.tsx`

Reference: `src/app/auth/login/page.tsx` for left-right split layout, `src/app/auth/complete-profile/page.tsx` for form patterns.

- [ ] **Step 1: Create register-org page**

```tsx
// src/app/auth/register-org/page.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { INDUSTRIES, ORG_SCALES } from "@/lib/constants/industries";

const SCALE_LABELS: Record<string, string> = {
  "1-10": "1-10人",
  "11-50": "11-50人",
  "51-200": "51-200人",
  "200+": "200+",
};

export default function RegisterOrgPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [industry, setIndustry] = useState("");
  const [scale, setScale] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const canSubmit = name.trim() && industry && scale && !loading;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/orgs/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          industry,
          scale,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "创建失败");
        return;
      }
      router.push("/chat");
      router.refresh();
    } catch {
      setError("创建失败，请稍后重试");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen">
      {/* Left branding panel */}
      <div className="hidden w-[45%] flex-col justify-center bg-gradient-to-br from-slate-900 to-slate-800 p-12 lg:flex">
        <div className="mx-auto max-w-md">
          <div className="mb-6 flex h-10 w-10 items-center justify-center rounded-md bg-blue-600">
            <svg
              className="h-5 w-5 text-white"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
              />
            </svg>
          </div>
          <h2 className="mb-3 text-2xl font-bold text-white">创建你的企业</h2>
          <p className="mb-8 text-slate-400 leading-relaxed">
            填写基本信息即可完成注册。创建后你将成为企业管理员，可以邀请成员加入。
          </p>
          <div className="rounded-lg bg-white/5 p-4">
            <p className="text-sm text-slate-400 leading-relaxed">
              ⚠️ 创建后需联系管理员分配套餐才能使用 AI 对话功能
            </p>
          </div>
        </div>
      </div>

      {/* Right form panel */}
      <div className="flex flex-1 items-center justify-center p-8">
        <div className="w-full max-w-sm">
          {/* Mobile header */}
          <div className="mb-8 lg:hidden">
            <h2 className="text-2xl font-bold">创建新企业</h2>
            <p className="text-muted-foreground">填写企业基本信息</p>
          </div>

          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium">
                企业名称 <span className="text-red-500">*</span>
              </label>
              <Input
                placeholder="例如：杭州XX科技有限公司"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={loading}
              />
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium">
                所属行业 <span className="text-red-500">*</span>
              </label>
              <Select value={industry} onValueChange={setIndustry} disabled={loading}>
                <SelectTrigger>
                  <SelectValue placeholder="请选择行业" />
                </SelectTrigger>
                <SelectContent>
                  {INDUSTRIES.map((item) => (
                    <SelectItem key={item} value={item}>
                      {item}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium">
                企业规模 <span className="text-red-500">*</span>
              </label>
              <div className="flex flex-wrap gap-2">
                {ORG_SCALES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setScale(s)}
                    disabled={loading}
                    className={`rounded-full border px-4 py-1.5 text-sm transition-colors ${
                      scale === s
                        ? "border-blue-600 bg-blue-50 text-blue-600"
                        : "border-border hover:bg-accent"
                    }`}
                  >
                    {SCALE_LABELS[s]}
                  </button>
                ))}
              </div>
            </div>

            <Button
              onClick={handleSubmit}
              disabled={!canSubmit}
              className="mt-2 w-full"
            >
              {loading ? "创建中..." : "创建企业"}
            </Button>

            {error && (
              <p className="text-sm text-red-500 text-center">{error}</p>
            )}

            <div className="text-center">
              <button
                onClick={() => router.push("/auth/choose-org")}
                className="text-sm text-muted-foreground hover:underline"
              >
                ← 返回选择
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify build passes**

Run: `bun run build`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/app/auth/register-org/page.tsx
git commit -m "feat: add /auth/register-org page — enterprise registration form"
```

---

## Chunk 4: Integration & Verification

### Task 12: Manual integration test

- [ ] **Step 1: Start dev server**

Run: `bun dev`

- [ ] **Step 2: Test the full flow — new user creating org**

1. Open `http://localhost:3000` in incognito
2. Log in with a phone number that has NO org binding
3. Complete profile if needed
4. Verify redirect to `/auth/choose-org` (not `/auth/bind-invite`)
5. Click "创建新企业"
6. Verify redirect to `/auth/register-org`
7. Fill: name="测试企业", industry="互联网/科技", scale="1-10"
8. Click "创建企业"
9. Verify redirect to `/chat`

- [ ] **Step 3: Test the flow — existing user joining org**

1. Open `http://localhost:3000` in a different incognito window
2. Log in with another phone number that has NO org binding
3. At `/auth/choose-org`, click "加入已有企业"
4. Verify redirect to `/auth/bind-invite`
5. Enter the org code from the previous org
6. Verify redirect to `/chat`

- [ ] **Step 4: Test already-bound user redirect**

1. While logged in as the org owner from step 2
2. Navigate to `/auth/choose-org` directly
3. Verify redirect to `/chat`

- [ ] **Step 5: Test invite deep link still works**

1. Log in as an unbound user
2. Navigate to `/invite/TESTCODE` directly
3. Verify it goes to `/auth/bind-invite?code=TESTCODE`, not `/auth/choose-org`

- [ ] **Step 6: Test org owner permissions**

1. Log in as the org owner
2. Go to `/console/settings` and note the org info
3. Verify the owner can see org account at `/console/org-account`

- [ ] **Step 7: Verify build passes**

Run: `bun run build`
Expected: No errors

- [ ] **Step 8: Commit any fixes**

```bash
git add -A
git commit -m "fix: address integration test issues"
```

(Skip this step if no fixes were needed.)

---

### Task 13: Final verification and lint

- [ ] **Step 1: Run lint**

Run: `bun run lint`
Expected: No errors (or only pre-existing warnings)

- [ ] **Step 2: Run full build**

Run: `bun run build`
Expected: Clean build, no type errors

- [ ] **Step 3: Fix any issues and commit**

```bash
git add -A
git commit -m "chore: fix lint issues"
```

(Skip if no fixes needed.)
