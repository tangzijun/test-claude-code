# 企业自助注册功能设计

## 概述

允许用户自助创建企业，成为企业管理员（owner），无需系统管理员介入。创建后企业无套餐无额度，需系统管理员手动分配套餐后才能使用 AI 对话功能。

## 用户流程

### 登录后路径变更

```
登录 → 完善资料(首次) → 选择方式页 → 加入已有企业(输入邀请码)
                                     → 创建新企业(填写企业信息)
                                     → 进入 /chat
```

**变更点**：`proxy.ts` 中未绑定企业的用户从重定向到 `/auth/bind-invite` 改为重定向到 `/auth/choose-org`。

### 新增页面

#### `/auth/choose-org` — 选择方式页

- 居中双卡片布局，与 `/auth/complete-profile` 风格一致
- 卡片 A「加入已有企业」→ 跳转 `/auth/bind-invite`
- 卡片 B「创建新企业」→ 跳转 `/auth/register-org`
- 底部退出登录按钮
- 已绑定企业的用户访问此页面直接重定向到 `/chat`

#### `/auth/register-org` — 企业注册页

- 左右分栏布局，与 `/auth/login` 风格一致
- 左侧品牌面板，含提示："创建后需联系管理员分配套餐才能使用 AI 对话功能"
- 右侧表单：
  - 企业名称（文本输入，必填）
  - 所属行业（下拉选择，必填）
  - 企业规模（pill 标签单选：1-10人 / 11-50人 / 51-200人 / 200+，必填）
- 提交后创建企业，用户自动绑定为 owner，跳转 `/chat`
- 底部返回链接 → `/auth/choose-org`

## 数据模型变更

### orgs 表（物理表 invite_codes）— 新增字段

| 字段 | 类型 | 说明 |
|------|------|------|
| `industry` | `varchar(100)` | 所属行业 |
| `scale` | `varchar(20)` | 企业规模，枚举值：`1-10` / `11-50` / `51-200` / `200+` |

现有字段不变：`id`, `name`, `code`, `maxUsers`, `createdBy`, `createdAt`, `updatedAt`。

### orgMembers 表（物理表 user_invite_bindings）— 新增字段

| 字段 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `role` | `varchar(20)` | `'member'` | 用户在企业中的角色：`owner` / `member` |

- 通过邀请码加入 → role = `member`
- 自助创建企业 → role = `owner`

### 不新增表

企业管理员权限通过 `orgMembers.role` 判断，不需要独立的权限表。

## API 设计

### 新增 API

#### `POST /api/orgs/register`

用户自助创建企业。

- **权限**：已登录 + 未绑定企业
- **入参**：
  ```json
  {
    "name": "string (必填)",
    "industry": "string (必填)",
    "scale": "string (必填, 枚举: 1-10 | 11-50 | 51-200 | 200+)"
  }
  ```
- **逻辑**：
  1. 校验用户未绑定企业
  2. 创建 org 记录（自动生成 8 位邀请码，写入 industry/scale，createdBy = 当前用户）
  3. 创建 orgMembers 记录（role = `owner`）
  4. 返回 org 信息（含邀请码）
- **不做**：不创建 orgBalance，不分配套餐
- **事务**：步骤 2-3 必须包裹在 `db.transaction()` 中，避免 org 创建成功但 member 绑定失败的部分状态
- **企业名称**：允许重复（现实中企业名可同名），管理后台通过 org code 区分

#### `GET /api/orgs/mine`

获取当前用户所属企业信息及角色。

- **权限**：已登录 + 已绑定企业
- **返回**：
  ```json
  {
    "org": { "id": "", "name": "", "code": "", "industry": "", "scale": "" },
    "role": "owner | member"
  }
  ```

#### `GET /api/orgs/[id]/members`

企业成员列表。

- **权限**：系统管理员（canManageOrgs）或 org owner
- **返回**：成员列表，含 userId、name、phone、role、boundAt

#### `DELETE /api/orgs/[id]/members/[userId]`

移除企业成员。

- **权限**：系统管理员（canManageOrgs）或 org owner
- **约束**：不能移除自己（owner）

### 现有 API 权限扩展

以下 API 的权限检查从"仅系统管理员"扩展为"系统管理员 **或** org owner"：

| API | 变更 |
|-----|------|
| `PUT /api/orgs/[id]` | 扩展，owner 可编辑 name/industry/scale（**不可修改 maxUsers**） |
| `POST /api/orgs/[id]/regenerate` | 扩展，owner 可重新生成邀请码 |

以下 API **不变**（仅系统管理员）：

| API | 说明 |
|-----|------|
| `POST /api/admin/orgs/[id]/subscribe` | 套餐分配 |
| `POST /api/admin/orgs/[id]/adjust-balance` | 余额调整 |
| `DELETE /api/orgs/[id]` | 删除企业 |

### 权限检查 helper

新增 helper 函数：

```typescript
// src/lib/org-auth.ts
async function getOrgRole(userId: string, orgId: string): Promise<'owner' | 'member' | null>
async function requireOrgOwner(userId: string, orgId: string): Promise<void> // 抛异常
async function requireOrgOwnerOrAdmin(userId: string, orgId: string): Promise<void> // owner 或系统管理员
```

**关键安全要求**：`requireOrgOwnerOrAdmin` 必须验证用户是**该特定 org** 的 owner，而非仅验证用户具有 owner 角色。虽然当前用户只能属于一个 org（unique 约束），但检查必须显式匹配 orgId。

## proxy.ts 路由变更

```
// 现有逻辑
未绑定用户 → /auth/bind-invite

// 变更为
未绑定用户 → /auth/choose-org
```

白名单新增：`/auth/choose-org`、`/auth/register-org`，允许未绑定用户访问。

两个新页面需复用与 `/auth/bind-invite` 相同的 proxy 守卫链：要求已登录 + 已完善资料 + 未绑定企业。已绑定用户访问时重定向到 `/chat`。

**`/invite/[code]` 深链接**：保持现有行为不变，直接跳转 `/auth/bind-invite?code=XXX`，不经过 choose-org 页面。

## Owner 权限总结

### 可以做

- 编辑企业信息（名称、行业、规模）
- 重新生成邀请码
- 查看企业成员列表
- 移除成员
- 查看企业账户和交易记录（所有成员均可）

### 不可以做

- 分配/变更套餐
- 调整余额
- 删除企业

## 对现有功能的影响

1. **bind-invite 页面**：保留不变，作为"加入已有企业"入口
2. **org-management 管理页**：不变，系统管理员仍可管理所有企业
3. **org-account 页面**：不变，所有企业成员可查看
4. **sidebar**：无变化，企业账户入口保持对所有已绑定用户可见
5. **数据库迁移**：orgMembers.role 默认值为 `member`，现有数据兼容
6. **`/invite/[code]` 深链接**：保持不变，仍直接跳转 bind-invite
7. **`generateCode()` 函数**：从现有路由中提取为共享工具函数 `src/lib/utils/invite-code.ts`

## 已知限制（v1）

- **Owner 转移**：不支持 owner 角色转移。如果 owner 被封禁/删除，需系统管理员介入。后续版本可增加转移功能。
- **自注册企业 maxUsers**：使用默认值（20），与管理员创建的企业一致。后续可根据套餐动态调整。

## 行业选项

预设行业列表（可在前端维护为常量）：

- 互联网/科技
- 金融
- 教育
- 医疗健康
- 制造业
- 零售/电商
- 房地产
- 咨询/专业服务
- 媒体/文娱
- 政府/公共事业
- 其他
