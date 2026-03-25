# Agent OS Core Boundary Definition

## 背景

当前 `digital-employees` 目录已经具备明显的 `Agent OS` 雏形：

- 有稳定的核心对象语言：`Persona / Task / Memory / Tool / Run / Truth`
- 有清楚的运行主链路：`Kernel -> Runtime -> Executor -> Recorder`
- 有相对独立的工具与托管集成子系统

但当前实现仍然混杂了三类不同层级的内容：

- 领域核心语义
- 应用层编排与外部接口适配
- UI 展示文案、中文标签、页面导向信息

这导致当前目录虽然概念上接近 `Agent OS`，但还不能称为真正的 `agent-os-core`。

如果要建立一个稳定的 `agent-os-core` 层，必须先明确：

1. 什么属于 core
2. 什么不属于 core
3. core 的最小对象模型是什么
4. core 的唯一主流程是什么
5. core 应如何与产品层、接口层、持久化层解耦

## 设计目标

本设计用于定义 `agent-os-core` 的边界，而不是直接定义 UI、数据库或 Next.js 路由结构。

本设计要解决：

1. `agent-os-core` 的职责范围
2. `agent-os-core` 的最小核心对象模型
3. `agent-os-core` 的唯一主流程
4. `agent-os-core` 与外层系统的关系
5. 当前 `digital-employees` 目录中哪些内容应迁出 core

本设计不覆盖：

- 具体数据库表结构
- Next.js App Router 路由设计
- 控制台页面与交互文案
- i18n 方案细节
- 部署、拆库、拆服务方案

## 一、Agent OS Core 的定义

`agent-os-core` 应定义为：

- 一个与 UI、路由、接口鉴权、数据库实现和本地化展示解耦的领域运行内核
- 它负责 Agent 的意图理解、实体解析、策略约束、草稿生成、执行编排与结果语义化
- 它不负责页面展示、外部协议包装、接口鉴权与具体持久化实现

### 一句话定义

`agent-os-core` 是一个 machine-readable、domain-first、runtime-centric 的领域内核，而不是数字员工产品功能模块的共享代码集合。

## 二、什么属于 Core

以下能力属于 `agent-os-core` 的职责范围。

### 1. 核心对象模型

core 应定义并维护最小核心对象：

- `Agent`
- `Persona`
- `Contact`
- `Task`
- `Memory`
- `ToolCapability`
- `Run`
- `Draft`
- `Truth`

### 2. 核心运行契约

core 应定义：

- runtime 输入契约
- kernel 输出契约
- execution result 契约
- truth/result/memory suggestion 契约
- machine-readable 状态与 reason code

### 3. 核心主流程

core 应拥有唯一主流程：

1. `loadContext`
2. `decideIntent`
3. `resolveEntities`
4. `enforcePolicy`
5. `buildDraft`
6. `execute`
7. `renderTruth`
8. `emitOutcome`

所有新能力都必须挂在这条主链路上，而不是绕开主链路另起流程。

### 4. 核心领域策略

core 应负责：

- `Contact` 权限与访问约束
- `Task` 的创建与更新约束
- `Memory` 的作用域规则
- `ToolCapability` 的使用约束
- `Truth` 的状态推导规则
- `Run` 的生命周期约束

### 5. 核心解析能力

core 应负责：

- `intent decision`
- `contact resolution`
- `contact access policy`
- draft 生成
- truth 渲染

这些属于运行时领域能力，不属于 UI 或 route adapter。

## 三、什么不属于 Core

以下内容必须排除在 `agent-os-core` 之外。

### 1. UI 和本地化文案

不属于 core：

- 中文提示
- 页面空状态文案
- 卡片标题
- toast/message
- 面向用户的引导句
- 展示标签映射

原则：

- core 只输出结构化状态、code、reason code、machine summary
- 中文或其他本地化文本由 presenter / adapter 层负责

### 2. 路由与接口包装

不属于 core：

- Next.js route DTO
- SSE/NDJSON 事件包装
- chat response format
- API error envelope
- request/response schema for app routes

原则：

- core 输出统一领域结果
- route adapter 再把领域结果包装为 HTTP/API 契约

### 3. 接口鉴权层

不属于 core：

- `Agent API Key`
- bearer token 解析
- key revoke / prefix / hash 逻辑
- 请求来源认证

原则：

- 鉴权层负责决定请求能否进入 Agent
- 进入 core 后不应再携带 API Key 语义

### 4. 持久化实现层

不属于 core：

- Drizzle schema
- MySQL table shape
- SQL 查询细节
- ORM mapping

原则：

- core 可以定义“需要存什么”的接口语义
- 但不能直接把 ORM 和数据库实现当成 core 自身

### 5. 产品层读模型

不属于 core：

- console 列表摘要
- quick view / filter query
- memory governance UI read model
- task list card model
- run attention view
- 页面跳转链接

这些属于 app-specific presenter / query model。

## 四、最小核心对象模型

`agent-os-core` 的一级核心对象建议收敛为以下 9 个。

### 1. `Agent`

长期存在的智能体主体。

负责：

- 核心归属根
- 当前人格与能力边界
- 联系人、任务、记忆、运行的聚合归属

### 2. `Persona`

结构化岗位档案。

负责：

- 身份
- 职责
- 规则
- 风格
- 能力边界

### 3. `Contact`

Agent 长期服务的对象。

负责：

- 当前交互主体
- 联系人私有记忆作用域
- 联系人权限边界

在当前架构前提下：

- `currentContact` 是 runtime 一级上下文对象
- `targetContact` 是 runtime 解析结果，不是一级上下文对象

### 4. `Task`

长期委派对象。

负责：

- 表达持续工作
- 表达调度或长期目标
- 可选指向某个 `targetContact`

### 5. `Memory`

统一长期认知对象。

内部作用域只允许：

- `agent`
- `contact`

不允许在 core 中引入：

- `conversation`
- `task`
- `channel`

作为 memory scope。

### 6. `ToolCapability`

Agent 被授予的平台能力子集。

不是工具市场展示对象，也不是 UI 工具卡片。

负责：

- 可用能力边界
- 执行参数契约
- 运行时使用约束

### 7. `Run`

执行事实中心。

负责：

- 一次真实执行的状态与产物归属
- 连接 `Contact / Task / Memory / ToolCapability / Truth`

### 8. `Draft`

结构化草稿对象。

负责：

- 在执行前表达拟定动作
- 为确认、澄清、执行前检查提供稳定结构

### 9. `Truth`

可信结果语义对象。

负责：

- 对一次运行的业务结果做 machine-readable 表达
- 表达 `understood / drafted / created / executed / incomplete` 这类语义

但注意：

- core 内部不应再使用中文状态值
- 应使用英文状态码和独立展示映射层

## 五、什么不是 Core 一级对象

以下对象可以存在，但不应进入 core 一级对象层。

### 1. `Conversation`

它是对话线程容器，不是 core 一级对象。

它负责：

- 组织消息历史
- 隔离对话上下文
- 为 conversation-style run 提供线程边界

但它不应主导 core 模型。

### 2. `Message`

它是输入输出载体，不是 core 一级对象。

外部消息接口可以存在，但 core 更关心：

- 输入触发
- 结构化请求
- 输出结果

而不是页面聊天消息气泡本身。

### 3. `Integration Catalog`

托管集成目录、展示描述、接入向导，不属于 core 一级模型。

### 4. `Viewer`

admin / member / console viewer 之类产品视角对象，不属于 core。

## 六、Core 的唯一主流程

`agent-os-core` 必须只有一条稳定主链路。

### 推荐主链路

1. `loadContext`
2. `decideIntent`
3. `resolveEntities`
4. `enforcePolicy`
5. `buildDraft`
6. `execute`
7. `renderTruth`
8. `emitOutcome`

### 各阶段职责

#### `loadContext`

加载运行所需的最小上下文：

- agent
- persona
- currentContact
- memory snapshots
- tool capabilities
- runtime trigger context

#### `decideIntent`

判断当前请求属于什么意图：

- 对话理解
- task create/update
- 设定更新
- 工具型动作
- 澄清回复

#### `resolveEntities`

将自然语言中的引用绑定为系统内真实对象：

- `targetContact`
- 任务目标
- 投递对象

该阶段属于 runtime，不属于 kernel。

#### `enforcePolicy`

检查约束：

- contact permissions
- tool capability constraints
- task update constraints
- memory scope constraints

#### `buildDraft`

输出结构化草稿：

- task draft
- identity draft
- action draft

#### `execute`

在满足执行条件时推进实际动作：

- 写内部对象
- 调工具能力
- 更新任务
- 形成 execution result

#### `renderTruth`

根据 execution result 与流程状态生成可信业务结果。

#### `emitOutcome`

输出统一 core 结果：

- truth
- draft
- execution result
- memory suggestions
- run payload

### 核心约束

任何新能力都不应绕过这条链路，直接在 route、service、UI helper 中自定义一套“快捷执行逻辑”。

## 七、Core 的输入输出边界

### Core 输入

`agent-os-core` 应只接受领域输入：

- `AgentSnapshot`
- `PersonaSnapshot`
- `CurrentContactSnapshot`
- `MemorySnapshot[]`
- `ToolCapability[]`
- `RuntimeTrigger`
- `IncomingMessage`

### Core 输出

`agent-os-core` 应只输出领域结果：

- `IntentDecision`
- `ResolvedEntities`
- `Draft`
- `ExecutionResult`
- `Truth`
- `MemorySuggestions`
- `RunOutcome`

### Core 不应直接输出

- 中文回复正文
- UI 卡片模型
- 页面标题
- stream delta 协议
- HTTP 响应 DTO

## 八、状态与文案分层原则

`agent-os-core` 必须严格区分四层：

1. machine state
2. reason code
3. API / adapter contract
4. localized presentation text

### 推荐策略

#### core 内部

只允许：

- 英文状态码
- machine-readable reason code
- 结构化 payload

#### adapter 层

负责：

- route contract
- stream event model
- API response envelope

#### presenter / app 层

负责：

- 中文标签
- 页面提示
- 卡片标题
- 聊天自然语言回复格式

## 九、当前 digital-employees 中应迁出 Core 的内容

从当前目录现状看，以下类型内容应视为非 core：

### 1. Display / View / Label

例如：

- `display-labels`
- `memory-display`
- `run-views`
- `task-views`
- `memory-views`

### 2. Chat Presentation

例如：

- `chat-messages`
- `chat-stream`

### 3. Route Contract

例如：

- `runtime-route-contracts`

### 4. Product Viewer 语义

例如：

- admin viewer
- quick view
- console filters
- page link generation

### 5. 鉴权与接口入口

例如：

- `Agent API Key`
- bearer token middleware
- request auth parsing

## 十、推荐目录分层

如果未来单独抽出 `agent-os-core`，建议至少分成四层：

### 1. `domain`

包含：

- core objects
- state codes
- policies
- truth model
- draft model

### 2. `application`

包含：

- use cases
- runtime pipeline orchestration
- core input/output assembly

### 3. `adapter`

包含：

- HTTP / route adapter
- stream adapter
- presenter mapping
- i18n text mapping

### 4. `infrastructure`

包含：

- Drizzle / MySQL
- external tool clients
- integration wrapper clients
- persistence implementations

## 十一、阶段性迁移原则

建立 `agent-os-core` 不应靠一次性大重写，而应按以下顺序迁移：

1. 先把 machine-readable 状态值从中文改为英文 code
2. 把 display / view / label / chat presentation 从 core 心智中剥离
3. 把 route contract 与 stream contract 移到 adapter 层
4. 把 `Agent API Key` 和其他 transport/auth 内容明确留在接口层
5. 再处理 Drizzle schema 与 persistence interface 的解耦

## 结论

`agent-os-core` 的关键不是把 `digital-employees` 改个名字，而是建立一条清晰边界：

- core 只表达领域对象、运行流程和 machine-readable 结果
- adapter 负责协议包装
- presenter 负责中文与 UI
- infrastructure 负责数据库与外部系统

如果做不到这条边界，最终得到的不会是 `agent-os-core`，而只是一个仍然混有页面语义、接口语义和数据库细节的共享业务目录。
