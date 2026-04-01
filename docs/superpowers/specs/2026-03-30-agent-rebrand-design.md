# 数字分身 Agent 改版设计文档

## 概述

将数字分身从"技能管理 + 对话"的工具形态，改版为以 **Agent** 为核心概念的产品。用户创建的不再是"技能"，而是一个有头像、职位、人设的 Agent——强调"AI 像同事一样为你工作"的协作伙伴感。

### 决策摘要

| 维度 | 决策 |
|------|------|
| 品牌名 | 保留「数字分身」 |
| 核心概念 | 技能 → Agent |
| 改版范围 | 全面换皮（所有界面） |
| 拟人化程度 | 轻度（头像 + 职位 + 简介） |
| 导航结构 | 直接术语替换，层级不动 |
| Landing 方向 | Agent 生产力方向 |
| 头像方案 | 系统预设 2D 像素风头像库 |
| 代码层面 | 不改（数据库表名、API 路径、变量名保持 skill） |

---

## 1. 术语映射

| 现有术语 | 新术语 | 适用场景 |
|---------|--------|---------|
| 技能 | Agent | 所有用户可见的界面 |
| 我的技能 | 我的 Agent | 控制台侧边栏 / 列表标题 |
| 创建技能 | 创建 Agent | 按钮文案 |
| 团队技能 | 团队 Agent | 团队详情页 |
| 技能分类 | Agent 分类 | 分类 Tab |
| 系统提示词 | 人设指令 | 创建/编辑表单 |
| 知识文档 | 知识库 | 保持或微调 |

代码、数据库、API 均保持 `skill` 不变，仅前端展示层做文案替换。

---

## 2. 数据模型变更

在现有 `skills` 表上新增两个字段：

```
avatarId  VARCHAR(50)   — 预设像素头像标识符，如 "pixel-developer"
jobTitle  VARCHAR(100)  — 职位名称，如 "营销文案专员"
```

不改任何已有字段。创建 Agent 时如不选头像，默认使用 `pixel-general`。

对话列表筛选依赖现有 `conversations.skillId` 字段按 Agent 过滤，无需新增字段。

---

## 3. 页面结构与用户流程

### 3.1 公开 Landing page（`/`，未登录）

保持营销页形式，文案切换到 Agent 方向：

- **Hero 区**
  - 主标题：「让 AI 像同事一样为你工作」
  - 副标题：「创建专属 Agent，赋予 AI 专业知识和人设，成为你的智能协作伙伴」
  - CTA：「免费开始」/「登录」

- **三栏特性**
  - 自定义 Agent — 设定人设指令与专业知识，打造专属 AI 同事
  - 知识库驱动 — 上传文档资料，让 Agent 基于你的业务知识回答
  - 多模型支持 — Claude、GPT-4o 等主流大模型自由切换

- **信任条**：数据加密 / 团队权限管控 / 用量追踪 / 免费体验（不变）

### 3.2 登录后主页（`/chat`）→ Agent 广场

移除现有的对话框和欢迎区，改为 Agent 卡片广场：

- **顶部**：搜索栏 + 「创建 Agent」按钮
- **分类 Tab**：全部 / 个人 Agent / 各团队名（复用现有分类逻辑）
- **卡片网格**：每张卡片展示——
  - 像素头像
  - Agent 名称（主标题）
  - 职位 / 一句话描述
  - 模型标识（小 badge，如 Claude、GPT-4o）
  - 使用次数或最近使用时间
  - 创建者标识（个人 / 团队名）
- **点击卡片**：进入该 Agent 的对话空间

### 3.3 Agent 对话空间（`/chat/[conversationId]`）

点击 Agent 卡片后进入，左右两栏布局：

**左侧边栏**：
- 顶部：当前 Agent 信息（像素头像 + 名称 + 职位）
- 「新建对话」按钮
- 仅该 Agent 的历史对话列表（按 `conversations.skillId` 过滤）
- 底部「返回广场」入口

**右侧主区**：
- 对话消息流（AI 回复使用该 Agent 的像素头像）
- 底部输入框

**交互逻辑**：
- 首次点击 Agent 卡片：自动创建新对话并进入
- 有历史对话时：默认进入最近一次对话

### 3.4 控制台（`/console`）

- 「我的技能」→「我的 Agent」
- 创建/编辑表单增加：头像选择器（像素头像网格点选）+ 职位输入框
- 「系统提示词」→「人设指令」
- 其余控制台页面做术语替换即可

---

## 4. 像素头像体系

### 4.1 预设头像集（16 个）

| avatarId | 职业形象 |
|----------|---------|
| `pixel-developer` | 开发工程师 |
| `pixel-designer` | UI/UX 设计师 |
| `pixel-marketer` | 营销专员 |
| `pixel-writer` | 文案/写作 |
| `pixel-analyst` | 数据分析师 |
| `pixel-support` | 客服专员 |
| `pixel-ops` | 运营专员 |
| `pixel-finance` | 财务会计 |
| `pixel-legal` | 法务顾问 |
| `pixel-hr` | 人力资源 |
| `pixel-product` | 产品经理 |
| `pixel-translator` | 翻译专员 |
| `pixel-researcher` | 研究员 |
| `pixel-sales` | 销售顾问 |
| `pixel-teacher` | 培训导师 |
| `pixel-general` | 通用助手（默认） |

### 4.2 视觉规范

- 尺寸：64×64px 原图，统一像素网格风格
- 配色：每个头像一个主色调，整体色板协调
- 格式：PNG，透明背景
- 存放路径：`public/avatars/pixel-{id}.png`
- 对话中缩略：32×32，CSS `image-rendering: pixelated` 保持像素锐利感

---

## 5. 改动范围清单

### 需改动的文件/区域

| 区域 | 改动内容 |
|------|---------|
| `src/lib/db/schema.ts` | `skills` 表加 `avatarId`、`jobTitle` 字段 |
| `drizzle/migrations/` | 新增 migration |
| `src/app/page.tsx` | Landing 文案重写 |
| `src/app/chat/page.tsx` | 从对话框改为 Agent 卡片广场 |
| `src/app/chat/[conversationId]/page.tsx` | 左侧边栏改为 Agent 维度对话列表 |
| `src/app/console/page.tsx` | 标题文案替换 |
| `src/app/console/skills/new/page.tsx` | 表单增加头像选择器、职位输入 |
| `src/app/console/skills/[id]/page.tsx` | 同上 |
| `src/components/chat/` | 对话气泡使用 Agent 头像 |
| `src/components/layout/sidebar.tsx` | 菜单文案替换 |
| `src/app/layout.tsx` | metadata 文案更新 |
| `public/avatars/` | 新增 16 个像素头像 PNG |
| 各 API route | 支持新增字段的读写（avatarId、jobTitle） |

### 不改的区域

- 数据库物理表名
- API 路由路径（`/api/skills/*`）
- 代码内部变量名（`skill`、`useSkills` 等）
- Auth 相关逻辑
- 团队/组织管理逻辑
