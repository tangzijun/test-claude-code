# Agent OS Contact Runtime And Runtime API Design

## 背景

现有 `Agent OS` 总纲中，一级核心对象为：

- `DigitalEmployee`
- `Persona`
- `Task`
- `Memory`
- `Tool`
- `Run`

这套框架已经明确了：

- 产品中心是 `DigitalEmployee`
- 技术中心是 `Runtime Engine`
- `Kernel` 负责结构化认知判断
- `Runtime` 负责上下文加载、权限校验、真实执行、状态推进与审计

但当前模型默认 runtime 的服务对象仍是泛化用户，尚未把“Agent 长期服务的对象”正式建模为一等 runtime 概念。这会阻碍以下能力的稳定设计：

- 联系人私有记忆
- 联系人导向任务
- 外部运行面 API
- Agent API Key 驱动的对外对话

因此需要把 `Contact` 提升为 `Agent OS Runtime` 的一级上下文对象，并据此重构核心对象关系、数据模型主轴与运行面接口。

## 设计目标

本设计要解决四件事：

1. 在不破坏现有 `Kernel / Runtime` 分层的前提下，将 `Contact` 正式引入 `Agent OS` 核心对象模型。
2. 明确 `Contact`、`Conversation`、`Run` 的关系，避免把对话线程容器误提升为核心业务中心。
3. 让 `Memory` 和 `Task` 能自然支持联系人导向语义。
4. 为后续 `Agent API Key` 驱动的运行面接口提供稳定的底层对象模型。

本设计不覆盖：

- 产品 UI 页面设计
- 平台层客户应用管理接口
- `Agent API Key` 详细鉴权协议
- 向量检索、复杂人群筛选、批量任务编排

## 一、升级后的 Agent OS 核心对象模型

### 升级前

原始一级核心对象：

- `DigitalEmployee`
- `Persona`
- `Task`
- `Memory`
- `Tool`
- `Run`

### 升级后

升级后的一级核心对象应为：

- `DigitalEmployee`
- `Persona`
- `Contact`
- `Task`
- `Memory`
- `Tool`
- `Run`

其中：

- `Contact` 是新增的一等核心对象
- `Conversation` 不进入一级核心对象层
- `Message` 不进入一级核心对象层

### 对象定位

#### `DigitalEmployee`

长期存在的 Agent 主体，是产品层主角，也是运行时归属根。

#### `Persona`

数字员工的结构化岗位档案，定义：

- 身份
- 职责
- 表达风格
- 管理规则
- 工具边界
- 记忆偏好

#### `Contact`

Agent 长期服务的对象，是 runtime 一级上下文对象，不是会话附属记录，也不是临时对话用户。

#### `Task`

长期委派对象，表示 Agent 持续被要求完成的工作。

#### `Memory`

长期认知层，是统一核心对象，但内部有不同作用域。

#### `Tool`

平台能力集合；Agent 只被授予其中一部分能力子集。

#### `Run`

一次真实执行实例，是 runtime 的执行事实中心。

## 二、核心对象关系

### `DigitalEmployee` 的根关系

一个 `DigitalEmployee`：

- 有一个当前生效的 `Persona`
- 服务多个 `Contact`
- 拥有多个 `Task`
- 拥有统一的 `Memory` 空间
- 被授予 `Tool` 能力子集
- 产生多个 `Run`

### `Persona` 的作用

`Persona` 不直接拥有运行结果，而是约束和影响：

- `Run` 的判断方式
- `Run` 的表达方式
- `Tool` 的允许范围
- `Memory` 的写入偏好

### `Contact` 的作用

`Contact` 是 Agent Runtime 的一级服务对象。

它直接影响：

- 当前 run 在服务谁
- 该读取哪组联系人私有记忆
- 是否允许执行联系人导向任务
- 对话线程的归属

### `Task` 的作用

`Task` 是长期委派对象，而不是联系人任务容器。

因此：

- `Task` 一定属于某个 `DigitalEmployee`
- `Task` 可选面向某个 `Contact`

也就是：

- `Task.targetContactId = null`
  表示全局任务、非联系人导向任务或群体性任务
- `Task.targetContactId != null`
  表示单联系人导向任务

### `Memory` 的作用

`Memory` 是统一核心对象，但内部存在两个逻辑作用域：

- `agent-scoped memory`
- `contact-scoped memory`

因此：

- 所有 `Memory` 一定属于某个 `DigitalEmployee`
- 部分 `Memory` 进一步作用于某个 `Contact`

### `Run` 的中心性

`Run` 是 runtime 的执行事实中心。

一个 `Run` 可直接关联：

- 一个 `DigitalEmployee`
- 可选一个 `Task`
- 可选一个 `Contact`
- 一组读取到的 `Memory`
- 一组实际调用的 `Tool`
- 一组审计事件

主轴应为：

- `Run -> Contact`

而不是：

- `Run -> Conversation -> Contact`

## 三、Conversation 的定位

`Conversation` 不属于一级核心对象。

它的正确定位是：

- 围绕 `Contact` 的对话线程容器
- 用于组织消息历史
- 用于隔离对话上下文
- 用于承载对话型 `Run` 的线程边界

它不应被提升为：

- Agent OS 的核心业务中心
- 运行事实的一级归属对象

因此：

- `Contact` 是服务对象
- `Conversation` 是交互容器

## 四、Kernel / Runtime 契约升级

### 原始契约问题

原始 `KernelInput` 主要围绕：

- `persona`
- `user`
- `tools`
- `memory`
- `runtime`
- `message`

这隐含了“当前调用者就是当前服务对象”的假设。

在引入 `Contact` 后，这个假设不再成立。

### 升级后的主体模型

runtime 中至少要区分两个主体：

- `actor`
- `contact`

#### `actor`

表示谁发起了这次调用，负责：

- 权限来源
- 调用来源
- 审计归属

#### `contact`

表示 Agent 当前在服务谁，负责：

- 个体化服务语境
- 联系人私有记忆归属
- 联系人导向运行归属

### 升级后的 `KernelInput` 方向

建议 `KernelInput` 至少包含：

- `persona`
- `actor`
- `contact?`
- `tools`
- `memory`
  - `agentSummaries`
  - `contactSummaries`
- `runtime`
  - `currentGoal`
  - `currentTaskSummary`
  - `conversationSummary`
  - `triggerType`
  - `contactBound`
  - `conversationId?`
- `message`

### 运行规则

- `conversation run` 必须绑定一个属于该 Agent 的 `Contact`
- `task run` 可选绑定 `Contact`
- `event run` 可选绑定 `Contact`
- `actor` 与 `contact` 可以相同，也可以不同

### mentioned contacts

消息中提到的其他联系人，不进入主 `KernelInput` 契约。

它们只应在以下阶段处理：

- entity resolution
- task draft 解析
- tool executor 参数组装
- delivery target 解析

## 五、数据模型原则

### 一级核心表

建议围绕以下主表构建：

- `digital_employees`
- `digital_employee_personas`
- `digital_employee_contacts`
- `digital_employee_tasks`
- `digital_employee_memories`
- `digital_employee_runs`

### 辅助表

- `digital_employee_conversations`
- `digital_employee_chat_messages`

### `digital_employee_contacts`

`Contact` 必须独立建表，而不是 Conversation 或 Message 的附属字段。

建议字段：

- `id`
- `employeeId`
- `name`
- `status`
- `notes`
- `metadata`
- `createdBy`
- `createdAt`
- `updatedAt`

### `digital_employee_tasks`

在现有任务表基础上，增加：

- `targetContactId nullable`

v1 仅支持：

- 单联系人目标
- 不支持联系人集合、筛选规则或动态人群

### `digital_employee_memories`

在现有记忆表基础上，增加：

- `scope`
- `contactId nullable`

并固定两种 scope：

- `agent`
- `contact`

约束：

- `scope = agent` 时，`contactId = null`
- `scope = contact` 时，`contactId` 必填

### `digital_employee_runs`

在现有运行表基础上，增加：

- `contactId nullable`

语义：

- `conversation run` 必须有 `contactId`
- `task/event run` 可有可无

### `digital_employee_conversations`

作为辅助线程容器存在，建议字段：

- `id`
- `employeeId`
- `contactId`
- `status`
- `createdBy`
- `createdAt`
- `updatedAt`

### `digital_employee_chat_messages`

建议直接挂接：

- `conversationId`
- `contactId`
- `runId`

这样每条消息都能回答：

- 属于哪条线程
- 属于哪个联系人
- 来自哪次运行

## 六、Task 与 Run 的联系人关系

`Task.targetContactId` 与 `Run.contactId` 不应被视为同一语义。

### `Task.targetContactId`

表示这个长期任务的长期默认目标对象。

### `Run.contactId`

表示这一次具体执行中，Agent 实际在服务谁。

### v1 建议规则

- 若 `Task.targetContactId = null`
  - `Run.contactId` 可空，可填具体联系人
- 若 `Task.targetContactId != null`
  - `Run.contactId` 默认继承该值
  - v1 不允许改成另一个联系人

这样可以兼顾：

- 全局任务
- 单联系人任务
- 运行时联系人落点

## 七、运行面接口原则

运行面接口服务的是 `Agent OS Runtime`，不是产品页面本身。

对外主轴应围绕：

- `Contact`
- `Message`
- `RunSummary`

### 1. Contact 资源

`Contact` 是运行面的一级资源。

最小接口建议：

- `POST /contacts`
- `GET /contacts`
- `GET /contacts/:contactId`
- 可选 `PATCH /contacts/:contactId`

### 2. Message 动作

主接口建议：

- `POST /contacts/:contactId/messages`
- `POST /contacts/:contactId/messages/stream`

语义：

- 向某个 `Contact` 发起一次对 Agent 的消息
- 系统内部找到或创建该 `agent + contact` 的默认活跃线程
- 写入用户消息
- 创建一次 `conversation run`
- 返回或推送运行结果

### 3. RunSummary 观测

建议提供：

- `GET /runs/:runId`
- 可选 `GET /contacts/:contactId/runs`

它们主要服务于：

- 调试
- 审计
- 运行追踪

## 八、运行面返回契约

### 同步接口返回

同步接口返回值建议强制包含：

- `assistantMessage`
- `run`
- `truth`

其中：

- `assistantMessage.content` 是自然语言
- `run` 只暴露摘要
- `truth` 是强制字段

示例：

```json
{
  "assistantMessage": {
    "id": "msg_xxx",
    "role": "assistant",
    "content": "已理解你的请求，今晚 12 点我会把日报发送给老板。",
    "createdAt": "2026-03-24T12:00:00.000Z"
  },
  "run": {
    "id": "run_xxx",
    "status": "completed",
    "triggerType": "conversation_run",
    "intentType": "task_create_or_update",
    "contactId": "contact_xxx",
    "summary": "系统已创建长期任务。"
  },
  "truth": {
    "state": "已创建",
    "reason": "系统已创建长期任务。"
  }
}
```

### `truth` 的地位

`truth` 必须强制存在。

原因：

- `run.status` 只能表达技术执行状态
- `truth.state` 才表达对用户的可信业务状态

两者不可互相替代。

### `run` 的边界

主响应中只暴露 `RunSummary`，不暴露完整内部执行细节。

建议最小字段：

- `id`
- `status`
- `triggerType`
- `intentType`
- `contactId`
- `summary`

### `run.id`

`run.id` 必须强制暴露。

它是：

- 运行追踪锚点
- 观测查询锚点
- 流式与同步结果统一的执行标识

## 九、流式协议原则

流式只是传输方式，不改变结果模型。

建议最小事件集合：

- `message_delta`
- `process`
- `done`
- `error`

### `message_delta`

用于逐步输出自然语言回复内容，不承担业务终态语义。

### `process`

作为可选辅助事件，只表示运行中的阶段提示：

- 正在理解请求
- 正在生成草稿
- 正在整理回复

`process` 不得作为：

- 成功依据
- `truth` 替代
- 最终 `run` 替代

### `done`

必须是强制终态事件，并携带最终：

- `assistantMessage`
- `run`
- `truth`

### `error`

必须是异常终态事件，携带：

- 错误信息
- 若可用则带 `runId`

## 十、总结

引入 `Contact` 后，`Agent OS` 应从“围绕泛化用户和聊天窗口的数字员工系统”，升级为“围绕服务对象、运行事实与可信表达的 Agent Runtime 系统”。

升级后的核心原则是：

1. `Contact` 是 Runtime 一级上下文对象。
2. `Conversation` 是内部线程容器，不是一等核心对象。
3. `Run` 是执行事实中心。
4. `Memory` 保持统一对象，但支持 `agent | contact` 两层作用域。
5. `Task` 可选面向 `Contact`，但不被收窄为联系人任务系统。
6. 运行面接口围绕 `Contact -> Message -> RunSummary` 组织。
7. 对外响应应同时返回自然语言回复与结构化运行结果。
8. `truth` 是运行面强制字段。

这份设计为后续两类工作提供基础：

- `Agent API Key` 与运行面鉴权设计
- 平台层对外能力与 `digital-employees` 内核的解耦设计
