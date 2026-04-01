# 数据库重命名重构 Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 统一三层概念命名 — organizations→teams（团队）、invite_codes→orgs（组织），消除代码与业务概念的歧义。

**Architecture:** 分层重命名：数据库 schema（Drizzle ORM 映射层，不改物理表名）→ 工具函数 → hooks → API 路由 → 组件 → 页面。每层完成后 `bun run build` 验证。

**Tech Stack:** Next.js App Router, Drizzle ORM, TypeScript, MySQL

---

## 重要说明

- **不改物理数据库表名**，只改 Drizzle schema 的 TypeScript 导出名和字段引用。这样无需数据库迁移，降低风险。
- `orgId` 字段在团队相关表中改为 `teamId`（TypeScript 层面），物理列名 `org_id` 不变，通过 Drizzle 的列映射保持兼容。
- API 路由目录需要物理重命名（影响 URL 路径）。
- 本计划约 70 个文件，按依赖关系分 7 个 Task 顺序执行。

---

## Task 1: Schema 层重命名

**Files:**
- Modify: `src/lib/db/schema.ts`

- [ ] **Step 1: 重命名 organizations 相关导出为 teams**

在 `schema.ts` 中：
- `organizations` 导出名 → `teams`（`mysqlTable("organizations", ...)` 物理表名不变）
- `organizationMembers` 导出名 → `teamMembers`（物理表名 `organization_members` 不变）
- 字段引用中 `organizations.id` → `teams.id` 等

- [ ] **Step 2: 重命名 inviteCodes 相关导出为 orgs**

- `inviteCodes` 导出名 → `orgs`（物理表名 `invite_codes` 不变）
- `userInviteBindings` 导出名 → `orgMembers`（物理表名 `user_invite_bindings` 不变）
- 权限字段 `canManageInviteCodes` → `canManageOrgs`（物理列名不变，通过列映射）

注意：`skills` 表和 `mcpServers` 表中的 `orgId` 字段改为 `teamId`（TypeScript 层面），物理列名 `org_id` 保持不变。

- [ ] **Step 3: 确认编译**

Run: `bunx tsc --noEmit 2>&1 | head -50`
Expected: 大量引用错误（后续 Task 修复）

- [ ] **Step 4: Commit**

```bash
git add src/lib/db/schema.ts
git commit -m "refactor: rename schema exports — organizations→teams, inviteCodes→orgs"
```

---

## Task 2: 工具函数层重命名

**Files:**
- Rename: `src/lib/org-auth.ts` → `src/lib/team-auth.ts`
- Modify: `src/lib/team-auth.ts` — 函数名 `verifyOrgMembership` → `verifyTeamMembership` 等，schema 引用更新
- Rename: `src/lib/invite-check.ts` → `src/lib/org-check.ts`
- Modify: `src/lib/org-check.ts` — 函数名 `hasValidInviteBinding` → `hasValidOrgBinding`，schema 引用更新
- Modify: `src/lib/admin-auth.ts` — 权限类型 `canManageInviteCodes` → `canManageOrgs`，schema 引用更新
- Modify: `src/lib/skills/access.ts` — 导入路径和函数调用更新

- [ ] **Step 1: 重命名 org-auth.ts → team-auth.ts 并更新内容**

```bash
git mv src/lib/org-auth.ts src/lib/team-auth.ts
```

文件内：
- `verifyOrgMembership()` → `verifyTeamMembership()`
- `verifyOrgOwner()` → `verifyTeamOwner()`
- `verifyOrgManager()` → `verifyTeamManager()`
- `getUserOrgIds()` → `getUserTeamIds()`
- schema 引用 `organizationMembers` → `teamMembers`

- [ ] **Step 2: 重命名 invite-check.ts → org-check.ts 并更新内容**

```bash
git mv src/lib/invite-check.ts src/lib/org-check.ts
```

文件内：
- `hasValidInviteBinding()` → `hasValidOrgBinding()`
- schema 引用 `userInviteBindings` → `orgMembers`，`inviteCodes` → `orgs`

- [ ] **Step 3: 更新 admin-auth.ts**

- 权限类型接口中 `canManageInviteCodes` → `canManageOrgs`
- schema 引用更新

- [ ] **Step 4: 更新 skills/access.ts**

- 导入路径 `org-auth` → `team-auth`
- 函数调用 `verifyOrgMembership` → `verifyTeamMembership`

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "refactor: rename utility functions — org-auth→team-auth, invite-check→org-check"
```

---

## Task 3: Hooks 层重命名

**Files:**
- Rename: `src/hooks/use-organizations.ts` → `src/hooks/use-teams.ts`
- Rename: `src/hooks/use-org-skills.ts` → `src/hooks/use-team-skills.ts`
- Rename: `src/hooks/use-org-mcp-servers.ts` → `src/hooks/use-team-mcp-servers.ts`
- Modify: `src/hooks/query-keys.ts`

- [ ] **Step 1: 重命名 use-organizations.ts → use-teams.ts 并更新**

```bash
git mv src/hooks/use-organizations.ts src/hooks/use-teams.ts
```

文件内：
- 类型：`Organization` → `Team`，`OrganizationDetail` → `TeamDetail`
- 函数：`useOrganizations` → `useTeams`，`useOrganization` → `useTeam`，`useCreateOrganization` → `useCreateTeam`，`useUpdateOrganization` → `useUpdateTeam`，`useDeleteOrganization` → `useDeleteTeam`，`useJoinOrganization` → `useJoinTeam`
- API 路径：`/api/organizations` → `/api/teams`
- query key 引用更新

- [ ] **Step 2: 重命名 use-org-skills.ts → use-team-skills.ts 并更新**

```bash
git mv src/hooks/use-org-skills.ts src/hooks/use-team-skills.ts
```

函数名中 `Org` → `Team`，API 路径 `/api/organizations` → `/api/teams`

- [ ] **Step 3: 重命名 use-org-mcp-servers.ts → use-team-mcp-servers.ts 并更新**

```bash
git mv src/hooks/use-org-mcp-servers.ts src/hooks/use-team-mcp-servers.ts
```

函数名中 `Org` → `Team`，API 路径 `/api/organizations` → `/api/teams`

- [ ] **Step 4: 更新 query-keys.ts**

- `organizationKeys` → `teamKeys`
- `orgSkillKeys` → `teamSkillKeys`
- `orgMcpServerKeys` → `teamMcpServerKeys`

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "refactor: rename hooks — use-organizations→use-teams, use-org-*→use-team-*"
```

---

## Task 4: API 路由重命名

**Directories to rename:**
- `src/app/api/organizations/` → `src/app/api/teams/`
- `src/app/api/invite-codes/` → `src/app/api/orgs/`
- `src/app/api/admin/organizations/` → `src/app/api/admin/teams/`

**Files to modify (内容更新):**
- 所有 `src/app/api/teams/` 下的 route.ts — schema 引用、工具函数引用
- 所有 `src/app/api/orgs/` 下的 route.ts — schema 引用
- `src/app/api/invite/[code]/route.ts` — schema 引用（团队邀请链接入口，保持路径不变）
- `src/app/api/invite/[code]/join/route.ts` — schema 引用
- `src/app/api/users/[id]/invite-code/route.ts` → 重命名为 `src/app/api/users/[id]/org/route.ts`
- `src/app/api/users/route.ts` — schema 引用
- `src/app/api/skills/list/route.ts` — orgId → teamId 引用
- `src/app/api/skills/console/route.ts` — schema 引用
- `src/app/api/chat/route.ts` — schema 引用（团队 MCP 加载等）
- `src/app/api/conversations/route.ts` — schema 引用
- `src/app/api/usage-stats/route.ts` — 统计引用
- `src/app/api/admins/route.ts` — 权限字段
- `src/app/api/admins/[id]/route.ts` — 权限字段
- `src/app/api/admin/skills/route.ts` — schema 引用

- [ ] **Step 1: 重命名 API 目录**

```bash
git mv src/app/api/organizations src/app/api/teams
git mv src/app/api/invite-codes src/app/api/orgs
git mv src/app/api/admin/organizations src/app/api/admin/teams
git mv "src/app/api/users/[id]/invite-code" "src/app/api/users/[id]/org"
```

- [ ] **Step 2: 更新 teams/ 下所有 route.ts 的 schema 引用和工具函数引用**

- `organizations` → `teams`，`organizationMembers` → `teamMembers`
- `org-auth` 导入路径 → `team-auth`
- 函数调用更新

- [ ] **Step 3: 更新 orgs/ 下所有 route.ts 的 schema 引用**

- `inviteCodes` → `orgs`，`userInviteBindings` → `orgMembers`

- [ ] **Step 4: 更新其他 API route 文件的引用**

依次更新：invite/[code]、users、skills、chat、conversations、usage-stats、admins 等路由中的 schema 引用和导入路径。

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "refactor: rename API routes — /organizations→/teams, /invite-codes→/orgs"
```

---

## Task 5: 组件层重命名

**Directories to rename:**
- `src/components/orgs/` → `src/components/teams/`
- `src/components/org-management/` → `src/components/team-management/`
- `src/components/invite-codes/` → `src/components/org-management/`（复用目录名）

**Files to rename & update:**
- `org-list.tsx` → `team-list.tsx`（OrgList → TeamList）
- `org-card.tsx` → `team-card.tsx`（OrgCard → TeamCard）
- `org-manager.tsx` → `team-manager.tsx`（OrgManager → TeamManager）
- `invite-code-manager.tsx` → `org-manager.tsx`（InviteCodeManager → OrgManager）
- `src/components/settings/invite-code-info.tsx` → `org-info.tsx`（InviteCodeInfo → OrgInfo）

**Other components to update (imports/references):**
- `src/components/skills/skills-list.tsx` — hook 导入更新
- `src/components/skills/skill-card.tsx` — orgId → teamId
- `src/components/skills/skill-form.tsx` — hook 导入更新
- `src/components/skills/skill-creator-chat.tsx` — API 路径更新
- `src/components/mcp/mcp-server-form.tsx` — hook 导入更新
- `src/components/admin-settings/admin-manager.tsx` — 权限标签
- `src/components/user-management/user-manager.tsx` — API 路径和标签
- `src/components/usage-stats/usage-stats-dashboard.tsx` — 统计标签（已在之前改为"团队"）
- `src/components/layout/sidebar.tsx` — 导航路径更新

- [ ] **Step 1: 重命名组件目录和文件**

注意：`src/components/org-management/` 当前是团队管理，需先移走再放组织管理。

```bash
# 团队相关
git mv src/components/orgs src/components/teams
git mv src/components/teams/org-list.tsx src/components/teams/team-list.tsx
git mv src/components/teams/org-card.tsx src/components/teams/team-card.tsx

# 团队管理 → team-management
git mv src/components/org-management src/components/team-management
git mv src/components/team-management/org-manager.tsx src/components/team-management/team-manager.tsx

# 组织邀请码 → org-management
git mv src/components/invite-codes src/components/org-management
git mv src/components/org-management/invite-code-manager.tsx src/components/org-management/org-manager.tsx

# 设置页组件
git mv src/components/settings/invite-code-info.tsx src/components/settings/org-info.tsx
```

- [ ] **Step 2: 更新重命名文件内的组件名和导入**

每个文件更新：组件名、类型名、hook 导入路径、API 路径。

- [ ] **Step 3: 更新其他引用这些组件的文件**

skills 相关组件、mcp 组件、admin 组件、sidebar 等。

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "refactor: rename components — orgs→teams, invite-codes→org-management"
```

---

## Task 6: 页面层重命名

**Directories to rename:**
- `src/app/console/orgs/` → `src/app/console/teams/`
- `src/app/console/org-management/` → `src/app/console/team-management/`
- `src/app/console/invite-codes/` → `src/app/console/org-management/`

**Files to update:**
- 所有 teams/ 下的 page.tsx / layout.tsx — 组件导入和 hook 导入更新
- org-management/page.tsx — 组件导入更新
- `src/app/console/settings/page.tsx` — InviteCodeInfo → OrgInfo 导入
- `src/app/invite/[code]/page.tsx` — hook 导入和属性名更新
- `src/app/console/page.tsx` — schema 引用更新
- `src/proxy.ts`（中间件）— 路径匹配更新

- [ ] **Step 1: 重命名页面目录**

```bash
# 团队页面
git mv src/app/console/orgs src/app/console/teams

# 团队管理（admin）
git mv src/app/console/org-management src/app/console/team-management

# 组织管理（admin，原 invite-codes）
git mv src/app/console/invite-codes src/app/console/org-management
```

- [ ] **Step 2: 更新所有页面文件的导入和引用**

依次更新 teams/ 下所有页面、team-management/page.tsx、org-management/page.tsx、settings/page.tsx、invite/[code]/page.tsx、console/page.tsx。

- [ ] **Step 3: 更新 sidebar.tsx 导航路径**

- `/console/orgs` → `/console/teams`
- `/console/org-management` → `/console/team-management`
- `/console/invite-codes` → `/console/org-management`

- [ ] **Step 4: 更新 proxy.ts 中间件路径匹配**

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "refactor: rename pages — /orgs→/teams, /invite-codes→/org-management"
```

---

## Task 7: 验证与清理

- [ ] **Step 1: 编译验证**

Run: `bun run build`
Expected: 编译通过，无错误

- [ ] **Step 2: 全局搜索残留引用**

检查以下关键词是否有遗漏：
- `organizationMembers`（应为 `teamMembers`）
- `inviteCodes`（schema 导出应为 `orgs`）
- `userInviteBindings`（应为 `orgMembers`）
- `/api/organizations`（应为 `/api/teams`）
- `/api/invite-codes`（应为 `/api/orgs`）
- `/console/orgs`（应为 `/console/teams`）
- `use-organizations`（应为 `use-teams`）
- `use-org-skills`（应为 `use-team-skills`）
- `org-auth`（应为 `team-auth`）
- `invite-check`（应为 `org-check`）

排除项：`.claude/` 目录、`docs/` 目录、`node_modules/`、migration 文件

- [ ] **Step 3: 更新 CLAUDE.md**

更新项目文档中的路由结构、数据模型描述等，使其与新命名一致。

- [ ] **Step 4: 最终 Commit 并推送**

```bash
git add -A
git commit -m "refactor: cleanup and update docs after rename"
git push
```
