# Agent API Key And Runtime Authorization Design

## 背景

在 `Agent OS Contact Runtime And Runtime API Design` 中，已经明确了运行面的大框架：

- `Contact` 是一级服务对象
- `Message` 是运行面主动作入口
- `Run` 是执行事实中心
- `Conversation` 是内部线程容器
- 运行面返回应同时包含：
  - `assistantMessage`
  - `run`
  - `truth`

这意味着运行面需要一套独立于站内用户登录态、也独立于客户应用管理凭证的鉴权模型。

该鉴权模型必须回答：

1. 谁被允许访问某个 Agent 的运行能力
2. 一个请求如何同时绑定：
   - 当前 `Agent`
   - 当前 `Contact`
3. 运行面接口如何保证：
   - 不能跨 Agent 访问联系人
   - 不能跨 Agent 读取消息历史
   - 不能伪造服务对象

因此需要引入 `Agent API Key`。

## 设计目标

本设计只解决运行面鉴权，不解决平台层客户应用管理面鉴权。

本设计目标：

1. 定义 `Agent API Key` 在整体体系中的定位
2. 定义 `Agent API Key` 的最小权限边界
3. 定义运行面接口的鉴权与归属校验规则
4. 为后续 Agent 平台控制台中的 Key 管理功能提供底层模型

本设计不覆盖：

- 客户应用级 API 凭证
- 平台管理员后台鉴权
- 复杂 scope/资源授权策略
- 细粒度 RBAC
- IP 白名单或签名校验增强

## 一、Agent API Key 的定位

### 核心定位

`Agent API Key` 是某个 Agent 的运行面访问凭证。

它回答的是：

- 谁被允许调用这个 Agent 的运行能力

它不回答：

- 谁管理这个 Agent
- 谁是这次消息服务的对象
- 当前客户应用有哪些 Agent

### 在整体体系中的位置

整个系统至少存在两类不同凭证：

#### 1. 客户应用管理面凭证

用于：

- 查询当前客户应用名下有哪些 Agent
- 管理 Agent 资源
- 管理 Agent Key

这类凭证不属于本设计范围。

#### 2. Agent API Key

用于：

- 创建联系人
- 查询联系人
- 向联系人发消息
- 读取联系人消息历史
- 查询运行摘要

它只服务运行面。

### 核心原则

`Agent API Key` 的边界必须固定为：

- 一个 Key 只绑定一个 Agent
- 一个 Key 只能访问这个 Agent 的运行面资源
- Key 是访问凭证，不是服务对象
- Key 不是联系人身份，不等于 `Contact`

## 二、Agent API Key 与 Runtime 的边界

### 核心原则

`Agent API Key` 只属于接口鉴权层，不属于 `Agent Runtime` 核心概念。

它的职责是：

- 认证请求是否有资格访问某个 Agent 的运行面接口
- 解析出当前请求对应哪个 Agent

它不负责：

- 参与 Agent 的判断逻辑
- 参与 Agent 的记忆逻辑
- 参与 Agent 的行为语义
- 作为 Runtime 中的人物主体

### 为什么 Key 不进入 Runtime 主体语义

当前系统只考虑外部消息场景，不考虑站内用户协作场景。

在这个前提下：

- 进入 Runtime 的唯一人物主体是 `currentContact`
- `Agent API Key` 只是 transport/auth 层凭证

因此：

- `Agent API Key` 不进入 `KernelInput`
- `Agent API Key` 不参与 Persona、Memory、Tool、Run 的判断上下文
- `Agent API Key` 不应被建模为 Runtime 中的 `actor`

### 进入 Runtime 后的主体

完成接口鉴权后，Runtime 内部只需要得到：

- 当前 `DigitalEmployee`
- 当前 `Contact`
- 当前消息内容

然后围绕：

- `persona`
- `contact`
- `memory`
- `tools`
- `runtime context`

生成这次 `Run`。

### 访问记录与运行主体的区别

如果后续需要记录：

- 是哪个 `apiKeyId` 发起了这次接口调用

它应进入：

- 请求日志
- 访问日志
- 审计元数据

而不是进入：

- Runtime 主体语义
- Kernel 认知上下文

## 三、Agent API Key 的最小数据模型

### 建议表

建议新增：

- `agent_api_keys`

建议字段：

- `id`
- `employeeId`
- `label`
- `keyPrefix`
- `keyHash`
- `status`
- `createdBy`
- `createdAt`
- `lastUsedAt`
- `revokedAt`

### 字段说明

#### `employeeId`

标识该 Key 绑定到哪个 Agent。

这是最核心的归属字段。

#### `label`

用于区分 Key 的用途，例如：

- `dingtalk-bot`
- `wechat-bridge`
- `internal-gateway`

#### `keyPrefix`

用于后台展示与定位某个 Key，例如：

- `agk_live_xxx`

#### `keyHash`

数据库中只保存 hash，不保存明文 Key。

#### `status`

建议至少支持：

- `active`
- `revoked`

#### `lastUsedAt`

用于观察 Key 是否仍在使用。

### 明文存储原则

创建 Key 时：

- 只在创建接口响应中回显一次完整明文 Key

此后：

- 后台仅展示 `keyPrefix`
- 数据库仅保存 `keyHash`

### v1 不引入的字段

v1 不建议引入：

- 多 Agent 绑定
- 复杂 scope 配置
- 资源白名单
- 渠道白名单
- 过期时间必填

这些都可以后续增强。

## 四、Agent API Key 的权限边界

### v1 的最小权限模型

v1 建议：

- 一个 Key 绑定一个 Agent
- 默认拥有该 Agent 的全部运行面权限

也就是：

- 允许访问该 Agent 的全部运行面接口

但这份能力属于接口访问边界，不属于 Runtime 内部行为语义。

### 为什么 v1 不做细粒度 scope

原因：

1. 当前重点是先把 Agent OS 的服务对象与运行面边界建立正确
2. 细粒度 scope 会迅速引入复杂授权矩阵
3. 运行面接口目前仍处于基础闭环阶段

因此 v1 最合理的策略是：

- 单 Agent
- 全运行面权限

### 后续可演进方向

后续如需增强，可再引入：

- `contacts:read`
- `contacts:write`
- `messages:write`
- `messages:read`
- `runs:read`

但这不应成为 v1 的阻塞点。

## 五、运行面鉴权流程

### 总流程

每个运行面请求应遵循以下鉴权步骤：

1. 从 `Authorization: Bearer <agent_api_key>` 读取明文 Key
2. 根据 `keyPrefix` / hash 查找对应 `agent_api_keys` 记录
3. 校验 Key 是否存在、是否处于 `active`
4. 解析出当前 `employeeId`
5. 对请求中的 `contactId`、`runId`、消息资源做归属校验
6. 归属校验通过后，再进入 Runtime

### 请求进入 runtime 后的确定信息

完成 Key 校验后，系统必须得到：

- 当前访问的 `DigitalEmployee`
- 当前可访问资源范围 = 该 Agent 的运行面资源
- 当前请求对应的 `contactId`（若接口需要）

### Contact 归属校验

当请求涉及 `contactId` 时，必须校验：

- 该 `Contact` 是否属于 Key 绑定的 `DigitalEmployee`

如果不属于，必须直接拒绝。

### Conversation 归属校验

虽然 `Conversation` 不作为外部一级资源暴露，但系统内部若根据 `contactId` 查找线程，必须确保：

- 该 conversation 属于当前 `employeeId`
- 该 conversation 也归属于当前 `contactId`

### Run 归属校验

当请求涉及 `runId` 查询时，必须校验：

- 该 `Run` 是否属于当前 `employeeId`

如果 `Run` 还带 `contactId`，则可进一步用于联系人维度过滤，但核心归属首先是 Agent。

## 六、运行面接口的鉴权规则

### 1. `POST /contacts`

要求：

- 使用有效 `Agent API Key`
- 创建的 `Contact` 自动归属到当前 Key 对应的 `employeeId`

客户端不得显式指定：

- `employeeId`

### 2. `GET /contacts`

要求：

- 只能列出当前 Agent 名下的联系人

### 3. `GET /contacts/:contactId`

要求：

- 该联系人必须属于当前 Agent

### 4. `POST /contacts/:contactId/messages`

要求：

- Key 必须有效
- `contactId` 必须属于当前 Agent
- 系统内部找到或创建该 `agent + contact` 的默认活跃 conversation
- 创建一次 `conversation run`

### 5. `GET /contacts/:contactId/messages`

要求：

- 该联系人必须属于当前 Agent
- 系统只返回该 Agent 与该 Contact 的当前消息窗口历史

### 6. `GET /runs/:runId`

要求：

- 该 `Run` 必须属于当前 Agent

### 规则总结

所有运行面接口都遵循同一原则：

- Key 决定当前 Agent
- 资源必须属于该 Agent
- 调用方不能跨 Agent 访问任何运行面资源

## 七、Agent API Key 与 Run / Audit 的关系

### Run 的主体归属

在当前“只有外部消息场景”的设计中：

- Runtime 的人物主体是 `currentContact`
- `Run.contactId` 是这次运行的主体归属字段

因此：

- `Agent API Key` 不应成为 `Run` 的业务主体字段

### 访问审计中的记录方式

如果需要保留 Key 使用痕迹，建议记录在：

- 访问日志
- 接口审计元数据
- 运行外层的 transport 审计

可记录：

- 本次请求使用了哪个 `apiKeyId`
- 本次请求命中了哪个 `employeeId`
- 本次请求最终形成了哪个 `runId`

### 核心原则

`apiKeyId` 是访问来源元数据，不是 Runtime 业务主体。

## 八、同步与流式响应中的 runId

### 同步接口

同步运行面接口中，`run.id` 必须强制返回。

### 流式接口

流式接口中：

- `done` 事件必须携带 `run.id`
- `error` 事件若 run 已创建，应尽量携带 `runId`

### 原则

`run.id` 是运行结果的稳定追踪锚点，不能缺失。

它用于：

- 查询运行详情
- 排查问题
- 对接平台后台审计与观察视图

## 九、错误处理原则

### 认证失败

以下情况视为认证失败：

- Key 不存在
- Key hash 不匹配
- Key 已吊销
- Key 状态不是 `active`

响应应直接为未授权，不进入 runtime。

### 归属失败

以下情况视为归属校验失败：

- `contactId` 不属于当前 Agent
- `runId` 不属于当前 Agent
- 尝试访问其他 Agent 的消息或资源

响应应为拒绝访问或资源不存在，避免泄漏跨 Agent 资源存在性。

### 执行失败

认证成功、资源归属成功后，如果 runtime 执行失败：

- 仍应生成或保留 `runId`（若已进入执行阶段）
- 同步响应中返回错误信息
- 流式响应中通过 `error` 事件返回错误信息

## 十、设计结论

`Agent API Key` 的定位必须明确为：

- 某个 Agent 的运行面访问凭证
- 接口鉴权层概念
- 与 `Contact` 严格分离
- 不进入 Runtime 核心主体语义

运行面鉴权的核心原则是：

1. 一个 Key 只绑定一个 Agent
2. Key 只决定当前 Agent
3. `Contact` 由请求显式指定或路径指定
4. 所有运行面资源都必须做 Agent 归属校验
5. Key 校验通过后，Runtime 仍然围绕 `Contact` 组织
6. 同步与流式接口都必须暴露 `run.id`

一句话总结：

- `Agent API Key` 证明“这个请求能不能进入某个 Agent 的对外接口”，`Contact` 决定“这个 Agent 现在在服务谁”。

这份设计为后续两类工作提供基础：

- Agent 平台控制台中的 Key 管理能力
- 运行面接口的具体 OpenAPI / route contract 设计
