# 支付宝余额充值首版设计

## 概述

为企业账户页接入支付宝 PC 网页收银台充值能力，支持组织 `owner/admin` 为组织充值 AI 余额。

本次仅实现“充值余额”闭环：
- 支付方式仅支持支付宝
- 支付形态仅支持 PC 网页收银台
- 金额仅支持固定档位
- 支付成功后通过支付宝异步回调自动到账

本次不包含：
- 套餐购买、续费、变更
- 微信支付
- 退款、人工审核、发票
- 自定义金额输入

## 目标

- 让组织 `owner/admin` 能在企业账户页发起支付宝充值
- 支付成功后自动增加 `org_balance.balance`
- 写入完整的支付订单和充值流水
- 为前端提供支付状态查询，兜底异步回调延迟

## 现状与约束

当前项目已具备以下基础能力：
- 已有 `org_balance`、`org_transactions`、`payment_orders` 表
- 已有企业账户页 `/console/org-account`
- 已有余额展示和交易流水展示能力
- 现有 AI 使用扣费逻辑已基于 `org_balance` 工作

本次设计遵循以下约束：
- 权限范围：仅组织 `owner/admin` 可发起充值
- 金额范围：首版使用服务端固定金额档位
- 入账时机：支付宝异步回调成功后自动到账
- 前端金额仅作展示，服务端必须再次校验

## 充值流程

### 用户主流程

1. 用户进入企业账户页 `/console/org-account`
2. 在“充值余额”区域选择一个固定充值档位
3. 前端调用创建充值订单接口
4. 后端校验权限和金额，创建 `payment_orders`
5. 后端调用支付宝 `pagePay` 生成收银台跳转 URL
6. 前端跳转到支付宝收银台
7. 用户完成支付后，支付宝异步调用回调接口
8. 后端验签、校验、幂等处理后完成入账
9. 前端通过订单状态查询接口看到订单已支付，并刷新余额和流水

### 服务端入账流程

1. 接收支付宝异步通知
2. 校验支付宝签名
3. 根据商户订单号查找内部 `payment_orders`
4. 校验订单类型为 `recharge`、支付方式为 `alipay`
5. 校验订单状态仍为 `pending`
6. 校验支付宝金额与内部订单金额一致
7. 在数据库事务中：
   - 更新 `payment_orders.status = paid`
   - 写入支付宝交易号和支付时间
   - 更新 `org_balance.balance += amount`
   - 写入 `org_transactions(type = recharge)`
8. 返回支付宝要求的成功响应

## 数据设计

本次尽量复用现有 billing 模型，不新增业务表。

### `payment_orders`

用于承载充值订单。

本次使用字段约束：
- `type = recharge`
- `paymentMethod = alipay`
- `status` 使用 `pending / paid / failed / cancelled`
- `amount` 记录订单支付金额
- `tradeNo` 记录支付宝交易号
- `metadata` 保存充值附加信息，如发起人、档位金额
- `paidAt` 记录实际支付成功时间

建议：
- 支付宝商户订单号使用内部订单唯一标识，保证全局唯一

### `org_balance`

本次只增加充值余额：
- 成功支付后仅更新 `balance`
- 不修改 `quotaBalance`

### `org_transactions`

支付成功后写入一条充值流水：
- `type = recharge`
- `amount` 为正数
- `paymentMethod = alipay`
- `paymentTradeNo` 记录支付宝交易号
- `operatorUserId` 记录发起用户
- `description` 记录充值说明

## 固定充值档位

首版固定档位由服务端常量维护，前端只展示。

建议首版档位：
- `100`
- `500`
- `1000`
- `5000`

后续如需扩展，可再改为后台配置或“固定档位 + 自定义金额”。

## API 设计

### `POST /api/billing/recharge-orders`

创建支付宝充值订单。

请求体：

```json
{
  "amount": 100
}
```

处理逻辑：
- 获取当前登录用户
- 校验用户已绑定组织
- 校验用户在组织中具备 `owner/admin` 权限
- 校验金额属于允许的固定档位
- 创建 `payment_orders(type = recharge, paymentMethod = alipay, status = pending)`
- 调用支付宝 `pagePay`
- 返回内部订单 id 和支付跳转 URL

响应示例：

```json
{
  "orderId": "xxx",
  "paymentUrl": "https://openapi.alipay.com/gateway.do?..."
}
```

### `POST /api/payment/alipay/notify`

支付宝异步通知接口。

处理逻辑：
- 读取支付宝回调参数
- 使用支付宝公钥验签
- 校验交易状态为成功
- 根据商户订单号查内部订单
- 校验订单类型、支付方式、金额、状态
- 在事务中完成订单更新、余额入账、流水写入
- 返回支付宝要求的成功字符串

### `GET /api/billing/recharge-orders/[id]`

查询订单状态，供前端轮询。

响应示例：

```json
{
  "id": "xxx",
  "status": "pending"
}
```

或：

```json
{
  "id": "xxx",
  "status": "paid",
  "paidAt": "2026-03-18T10:00:00.000Z"
}
```

## 页面设计

修改页面：
- `/console/org-account`

修改组件：
- `src/components/org-account/org-account-dashboard.tsx`

交互设计：
- 在“充值余额”卡片中新增“支付宝充值”入口
- 展示固定充值档位按钮
- 点击档位后创建订单并直接跳转支付宝收银台
- 用户从支付页返回后，页面轮询订单状态
- 支付成功后刷新余额和交易流水
- 支付取消、关闭、超时则提示失败或处理中

首版不新增独立支付结果页，可使用当前页面完成状态刷新和提示。

## 支付服务抽象

建议新增轻量支付宝适配层，例如：
- `src/lib/payment/alipay.ts`

职责仅包括：
- 生成支付宝 `pagePay` 请求
- 验证异步通知签名
- 标准化支付回调字段

本次不引入完整的多支付渠道统一抽象，避免为首版充值过度设计。后续接微信支付时再抽象公共 `PaymentService`。

## 权限规则

创建充值订单时：
- 组织 `owner` 允许
- 组织 `admin` 允许
- 普通组织成员禁止

查询订单状态时：
- 仅订单所属组织的 `owner/admin` 可查询

支付回调时：
- 不依赖用户会话
- 仅依赖支付宝签名和内部订单校验

## 错误处理

### 创建订单阶段

- 未登录：返回 `401`
- 用户无组织：返回 `400` 或 `403`
- 用户无 `owner/admin` 权限：返回 `403`
- 金额不在固定档位内：返回 `400`
- 支付宝下单失败：返回 `502` 或 `500`

### 回调阶段

- 验签失败：拒绝入账
- 订单不存在：拒绝入账
- 订单已支付：按幂等成功处理，不重复入账
- 支付金额不匹配：拒绝入账
- 支付状态不是成功：不入账
- 数据库事务失败：订单不得处于“已入账但未记流水”的中间态

### 前端展示阶段

- 支付完成但回调未到：订单查询仍为 `pending`，提示“支付处理中”
- 用户主动关闭收银台：保留原余额，不做任何变更

## 幂等与一致性

回调处理必须满足：
- 同一商户订单号只允许首次成功入账
- 重复通知不会重复增加余额
- 订单状态更新、余额更新、流水写入必须放在同一数据库事务内

建议以 `payment_orders.status` 是否仍为 `pending` 作为首层幂等条件。

## 环境变量

需要新增支付宝相关配置：
- `ALIPAY_APP_ID`
- `ALIPAY_PRIVATE_KEY`
- `ALIPAY_PUBLIC_KEY`
- `ALIPAY_GATEWAY_URL`
- `ALIPAY_NOTIFY_URL`
- `ALIPAY_RETURN_URL`

如区分沙箱与生产，可通过不同环境变量值控制，不在业务代码中硬编码环境切换逻辑。

## 测试与验收

### 接口测试

- `owner/admin` 可以成功创建充值订单
- 普通成员不能创建充值订单
- 非法金额会被拒绝
- 创建订单后写入 `payment_orders.pending`
- 订单状态查询接口正确返回 `pending / paid`

### 回调测试

- 验签成功且金额正确时，订单变 `paid`
- 支付成功后 `org_balance.balance` 正确增加
- 支付成功后生成 `org_transactions.recharge`
- 重复回调不会重复加余额
- 金额不匹配时拒绝入账

### 页面测试

- 企业账户页能展示固定充值档位
- 点击后能跳转支付宝收银台
- 支付成功后能看到余额变化
- 支付成功后能看到新增充值流水

## 后续扩展

本次设计为首版充值闭环，后续可在此基础上扩展：
- 微信支付
- 套餐购买与续费复用支付基础层
- 自定义金额
- 后台配置充值档位
- 退款与对账能力
