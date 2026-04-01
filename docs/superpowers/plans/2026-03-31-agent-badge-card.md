# Agent Badge Card Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将 `/chat` 和控制台中的 Agent 卡片统一改造成“轻拟物工牌”样式，并保持现有头像、跳转和管理交互可用。

**Architecture:** 新增一个可复用的 `AgentBadgeCard` 组件作为统一视觉骨架，内部封装挂绳区、名条、头像区、内容区和底部动作区。聊天页和控制台都复用同一组件，通过 `variant` 决定信息密度与交互插槽，避免维护两套视觉实现。

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, Tailwind CSS v4, shadcn/ui, ESLint

---

### Task 1: 建立工牌卡片基础组件

**Files:**
- Create: `src/components/agents/agent-badge-card.tsx`
- Modify: `src/components/ui/agent-avatar.tsx`
- Test: `bun run lint -- src/components/agents/agent-badge-card.tsx src/components/ui/agent-avatar.tsx`

- [ ] **Step 1: 先复核现有头像与卡片依赖**

Run: `sed -n '1,220p' src/components/ui/agent-avatar.tsx && sed -n '1,260p' src/components/skills/skill-card.tsx`
Expected: 能确认 `AgentAvatar` 已支持真实图片，现有控制台卡片仍是普通列表卡。

- [ ] **Step 2: 写最小可复用的工牌骨架组件**

Create `src/components/agents/agent-badge-card.tsx` with:

```tsx
type AgentBadgeCardProps = {
  variant: "chat" | "console";
  name: string;
  avatarId?: string | null;
  jobTitle?: string | null;
  description?: string | null;
  category?: string | null;
  teamName?: string | null;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  disabled?: boolean;
  onClick?: () => void;
  className?: string;
};
```

Render:
- 简化挂绳区
- 顶部黑色名条
- 放大的 `AgentAvatar`
- 主内容区
- 虚线分隔
- 底部元信息/动作区

- [ ] **Step 3: 用最小样式支持两种变体**

In `src/components/agents/agent-badge-card.tsx`:
- `variant="chat"`：展示优先，头像更大，描述最多两行
- `variant="console"`：管理优先，底部允许放更多 `meta` 与 `actions`

- [ ] **Step 4: 运行局部 lint 验证基础组件**

Run: `bun run lint -- src/components/agents/agent-badge-card.tsx src/components/ui/agent-avatar.tsx`
Expected: exit code 0

### Task 2: 替换聊天页 Agent 选择卡片

**Files:**
- Modify: `src/app/chat/page.tsx`
- Modify: `src/components/agents/agent-badge-card.tsx`
- Test: `bun run lint -- src/app/chat/page.tsx src/components/agents/agent-badge-card.tsx`

- [ ] **Step 1: 在聊天页接入工牌组件**

Update `src/app/chat/page.tsx`:
- 用 `AgentBadgeCard variant="chat"` 替换当前普通白卡
- 保留 `handleAgentClick(skill)` 点击逻辑
- 继续显示 `skill.name`、`jobTitle`、`description`、`category`、`teamName`

- [ ] **Step 2: 调整网格密度与卡片留白**

In `src/app/chat/page.tsx`:
- 保持响应式网格，但增大 `gap`
- 避免工牌卡片在小屏下过窄
- 确保禁用态和 hover 态仍然清晰

- [ ] **Step 3: 运行聊天页相关 lint**

Run: `bun run lint -- src/app/chat/page.tsx src/components/agents/agent-badge-card.tsx`
Expected: exit code 0

### Task 3: 替换控制台 Agent 管理卡片

**Files:**
- Modify: `src/components/skills/skill-card.tsx`
- Modify: `src/components/skills/skills-list.tsx`
- Modify: `src/components/agents/agent-badge-card.tsx`
- Test: `bun run lint -- src/components/skills/skill-card.tsx src/components/skills/skills-list.tsx src/components/agents/agent-badge-card.tsx`

- [ ] **Step 1: 扩展控制台卡片所需字段和插槽**

Update `src/components/skills/skill-card.tsx` to render:
- `AgentBadgeCard variant="console"`
- 顶部仍可点击进入编辑页
- 底部 `meta` 显示文档数、版本数、最近修改时间
- 底部 `actions` 放启用开关和删除按钮

- [ ] **Step 2: 修正动作区事件边界**

In `src/components/skills/skill-card.tsx`:
- 保留 `onClick` 跳转编辑
- 开关和删除按钮区域继续 `stopPropagation()`
- 删除对话框交互保持不变

- [ ] **Step 3: 如有必要调整列表容器间距**

Update `src/components/skills/skills-list.tsx`:
- 保持当前单列列表或调整为更适合工牌卡片的间距
- 不改变空状态和创建按钮逻辑

- [ ] **Step 4: 运行控制台相关 lint**

Run: `bun run lint -- src/components/skills/skill-card.tsx src/components/skills/skills-list.tsx src/components/agents/agent-badge-card.tsx`
Expected: exit code 0

### Task 4: 全量验证与收尾

**Files:**
- Verify: `src/app/chat/page.tsx`
- Verify: `src/components/skills/skill-card.tsx`
- Verify: `src/components/agents/agent-badge-card.tsx`
- Verify: `src/components/ui/agent-avatar.tsx`
- Test: `bun run lint -- src/app/chat/page.tsx src/components/skills/skill-card.tsx src/components/skills/skills-list.tsx src/components/agents/agent-badge-card.tsx src/components/ui/agent-avatar.tsx`
- Test: `bun run build`

- [ ] **Step 1: 跑卡片相关 lint**

Run: `bun run lint -- src/app/chat/page.tsx src/components/skills/skill-card.tsx src/components/skills/skills-list.tsx src/components/agents/agent-badge-card.tsx src/components/ui/agent-avatar.tsx`
Expected: exit code 0

- [ ] **Step 2: 跑完整构建验证**

Run: `bun run build`
Expected: exit code 0

- [ ] **Step 3: 人工检查关键场景**

Check:
- `/chat` 工牌卡片视觉完整
- 控制台工牌卡片显示文档数/版本/最近修改
- 启用开关、删除按钮不误触发整卡跳转
- 头像正常显示，fallback 仍可用

- [ ] **Step 4: 汇总变更和剩余风险**

Report:
- 变更组件
- 实际验证命令
- 若未补 Playwright，可明确说明本次主要依赖 lint + build + 页面人工检查
