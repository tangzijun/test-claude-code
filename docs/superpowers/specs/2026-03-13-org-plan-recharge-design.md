# 组织套餐与AI余额充值

## 概述

为组织提供套餐订阅 + 余额充值的混合计费模式。组织购买月/年套餐获得每月额度，超出部分从充值余额扣费，余额用完则不可用。

## 前置依赖

数据库表重命名（独立任务）：
- `invite_codes` → `orgs`
- `user_invite_bindings` → `org_members`
- `organizations` → `teams`
- `organization_members` → `team_members`
- 相关字段 `orgId` 在团队相关表中改为 `teamId`
- API 路由、hooks、组件同步调整

本文档中的表名和 API 路径使用重命名后的新名称。

## 三层结构

- **组织（orgs）**：管理员创建，用户绑定后才能使用系统。套餐和余额挂在此级别。
- **团队（teams）**：用户自建的协作群组，共享技能和 MCP。与计费无关。
- **用户（user）**：个人账户，属于某个组织。

## 商业模式

- 套餐订阅 + 余额混合制
- 月付/年付可选，手动续费
- 按 AI 调用额度（金额）定价
- 套餐额度用完后自动从充值余额扣费，余额也没了才停用
- 支付方式：微信支付 + 支付宝
- 套餐由平台管理员后台动态配置
- 组织 owner/admin 可操作套餐和充值
- MVP 阶段仅控制组织整体额度，不限制单人用量

## 数据模型

### 新增表

#### `plans`（套餐定义）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | varchar(36) PK | |
| name | varchar(100) | 套餐名称 |
| description | text | 套餐描述 |
| monthlyPrice | decimal(10,2) | 月付价格 |
| yearlyPrice | decimal(10,2) | 年付价格 |
| monthlyQuota | decimal(10,2) | 每月包含额度（元） |
| status | enum('active','archived') | 状态 |
| sortOrder | int | 排序 |
| createdAt | datetime | |
| updatedAt | datetime | |

#### `org_subscriptions`（组织订阅）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | varchar(36) PK | |
| orgId | varchar(36) FK→orgs | |
| planId | varchar(36) FK→plans | |
| cycle | enum('monthly','yearly') | 计费周期 |
| startDate | datetime | 开始日期 |
| endDate | datetime | 到期日期 |
| status | enum('active','expired','cancelled') | |
| createdAt | datetime | |

一个组织同一时间只有一个 active 订阅。

#### `org_balance`（组织余额）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | varchar(36) PK | |
| orgId | varchar(36) FK→orgs, UNIQUE | |
| balance | decimal(16,8) | 充值余额 |
| quotaBalance | decimal(16,8) | 当前套餐剩余额度 |
| quotaResetAt | datetime | 额度下次重置时间 |
| updatedAt | datetime | |

扣费优先用 quotaBalance，用完扣 balance。

#### `org_transactions`（交易流水）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | varchar(36) PK | |
| orgId | varchar(36) FK→orgs | |
| type | enum('subscribe','renew','recharge','consume','refund','system') | 交易类型 |
| amount | decimal(16,8) | 金额（正为入账，负为扣费） |
| balanceBefore | decimal(16,8) | 变动前余额 |
| balanceAfter | decimal(16,8) | 变动后余额 |
| description | varchar(500) | 描述 |
| paymentMethod | enum('wechat','alipay','system') | 支付方式 |
| paymentTradeNo | varchar(200) | 第三方支付单号 |
| operatorUserId | varchar(36) | 操作人 |
| createdAt | datetime | |

#### `payment_orders`（支付订单）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | varchar(36) PK | |
| orgId | varchar(36) FK→orgs | |
| type | enum('subscription','recharge') | 订单类型 |
| amount | decimal(10,2) | 支付金额 |
| status | enum('pending','paid','failed','cancelled') | |
| paymentMethod | enum('wechat','alipay') | |
| tradeNo | varchar(200) | 第三方支付单号 |
| metadata | json | 额外信息（如 planId, cycle 等） |
| paidAt | datetime | |
| createdAt | datetime | |
| updatedAt | datetime | |

### 修改现有表

- `ai_usage_logs` 新增 `orgId` 字段，记录调用归属组织

## 扣费流程

```
用户发起 AI 调用
  → 查找用户所属组织（通过 org_members）
  → 检查组织余额：quotaBalance + balance > 0？
    → 否：返回错误"余额不足，请充值"
    → 是：正常调用，流式返回
  → 调用完成，获取实际 gatewayCost
  → 扣费顺序：先扣 quotaBalance，不够再扣 balance
  → 写入 org_transactions（type=consume）
  → ai_usage_logs 记录 orgId
```

要点：
- 先调用后扣费（流式响应，调用前不知精确费用）
- 调用前只做粗略余额检查，防止余额为 0 时还能调用
- 允许单次调用的小额透支，下次调用前检查 ≤ 0 才拦截
- 无组织的用户不允许使用 AI

## 套餐订阅流程

### 购买/续费

```
组织 owner/admin 选择套餐和周期（月/年）
  → 创建 payment_orders（status=pending）
  → 调起微信/支付宝支付
  → 支付成功回调：
    → payment_orders 更新为 paid
    → 创建/更新 org_subscriptions（计算 endDate）
    → org_balance.quotaBalance 设为套餐 monthlyQuota
    → org_balance.quotaResetAt 设为下月同日
    → 写入 org_transactions（type=subscribe 或 renew）
```

### 变更套餐（立即生效，差价补退）

```
用户从套餐 A 换到套餐 B
  → 计算套餐 A 剩余天数的未使用金额
  → 计算套餐 B 同等剩余天数的应付金额
  → 差价 = B费用 - A退费
    → 差价 > 0：支付差价
    → 差价 ≤ 0：差额充入组织 balance
  → 立即生效：订阅切换为 B，quotaBalance 重置为 B 的月额度
  → endDate 不变（继承原周期）
```

### 套餐额度重置（定时任务）

- 每天检查：quotaResetAt ≤ 当前时间 且订阅仍 active
- 重置 quotaBalance 为套餐的 monthlyQuota
- quotaResetAt 推后一个月
- 额度不累积，未用完直接重置

### 到期处理

- 到期前 7/3/1 天：组织设置页显示到期提醒
- 到期后：subscription 状态变为 expired，quotaBalance 清零，仅靠充值余额可继续使用

## 充值流程

```
组织 owner/admin 进入组织账户页 → 充值
  → 选择固定档位（50/100/500/1000）或输入自定义金额
  → 选择支付方式（微信/支付宝）
  → 创建 payment_orders（type=recharge, status=pending）
  → 调起支付
  → 支付成功回调：
    → payment_orders 更新为 paid
    → org_balance.balance += 充值金额
    → 写入 org_transactions（type=recharge）
```

## 支付对接架构

- 统一 `PaymentService`，对外暴露 `createOrder` / `handleCallback` / `queryStatus`
- 微信支付和支付宝各一个适配器，实现相同接口
- 回调路由：`/api/payment/wechat/notify` 和 `/api/payment/alipay/notify`
- 回调中做幂等校验（通过 tradeNo 防重复处理）
- 前端轮询支付结果作为回调延迟的兜底

## API 设计

### 套餐管理（平台管理员）

- `GET /api/admin/plans` — 套餐列表
- `POST /api/admin/plans` — 创建套餐
- `PUT /api/admin/plans/[id]` — 编辑套餐
- `PUT /api/admin/plans/[id]/archive` — 归档套餐

### 组织账户（组织管理员 + 普通用户只读）

- `GET /api/orgs/[id]/account` — 获取套餐、余额、额度信息
- `GET /api/orgs/[id]/transactions` — 交易流水列表

### 订阅操作（组织管理员）

- `POST /api/orgs/[id]/subscribe` — 购买/变更套餐（创建支付订单）
- `POST /api/orgs/[id]/renew` — 续费（创建支付订单）

### 充值（组织管理员）

- `POST /api/orgs/[id]/recharge` — 创建充值订单

### 支付回调

- `POST /api/payment/wechat/notify` — 微信支付回调
- `POST /api/payment/alipay/notify` — 支付宝支付回调
- `GET /api/payment/orders/[id]/status` — 前端轮询支付结果

### 平台管理员扩展

- `GET /api/admin/orgs` — 组织列表（含套餐、余额信息）
- `POST /api/admin/orgs/[id]/adjust-balance` — 手动调整余额

## 管理后台页面

### 套餐管理页（新增）

- 套餐列表：名称、月价、年价、月额度、状态、排序
- 增删改：创建、编辑、归档（不删除，历史订阅需要引用）
- 侧边栏入口："管理 → 套餐"

### 组织管理页（扩展现有）

- 组织列表增加列：当前套餐、余额、套餐额度剩余、到期时间
- 支持管理员手动调整余额（记录 org_transactions type=system）

### 交易流水页（新增）

- 按组织/时间范围筛选
- 展示：时间、组织、类型、金额、变动前后余额、操作人、支付方式

## 用户端页面

### 组织账户页（侧边栏新增入口）

所有已绑定组织的用户可见，套餐/充值操作仅组织管理员可操作。

**页面内容：**
- 套餐信息卡片：当前套餐名、到期时间、本月额度进度条（已用/总额度）
- 余额卡片：当前充值余额
- 操作区（管理员可见）：变更套餐、续费、充值
- 交易记录：近期流水列表

**普通用户视角：**
- 只能看到组织名称、当前套餐、余额和额度（只读）
- 无操作按钮

### 余额不足提示

- 余额低时，对话页顶部黄色提示条
- 余额为 0 时，发送前拦截，弹窗引导充值
