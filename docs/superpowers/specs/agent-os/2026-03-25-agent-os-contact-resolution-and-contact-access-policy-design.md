# Agent OS Contact Resolution And Contact Access Policy Design

## 背景

在前置设计中，已经明确了以下架构判断：

- `Contact` 是 `Agent OS Runtime` 的一级核心对象
- `Conversation` 只是内部线程容器，不是一等核心对象
- `Run` 是执行事实中心
- `Memory` 采用统一对象 + `scope=agent|contact` 的双作用域模型
- 运行面接口围绕 `Contact -> Message -> RunSummary` 组织
- `Agent API Key` 只属于接口鉴权层，不参与 Agent 本身行为语义
- 当前系统只考虑外部消息场景，不考虑站内用户协作场景

在这个前提下，runtime 的主体语义已经进一步收敛为：

- `currentContact`

也就是说：

- 不再需要独立的 `actor` 核心概念
- 进入 runtime 的唯一人物主体是当前正在与 Agent 交互的 `Contact`

但仅有 `currentContact` 仍不足以支撑真实业务。

例如：

- 当前联系人是我
- 我对 Agent 说：“每天 12 点给 xxx 发一个日报总结”

此时系统还必须回答：

- `xxx` 是谁
- 他是否是 Agent 的联系人
- 他的邮箱是什么
- 当前联系人是否有权引用他
- 当前联系人是否有权知道他的身份信息
- 当前任务是否可以继续创建

因此，`Agent OS` 需要一套明确的：

- `contact resolution`
- `contact access policy`

设计。

## 设计目标

本设计要解决四件事：

1. 定义 `currentContact` 与 `targetContact` 的不同角色
2. 定义 `contact-resolver` 在 runtime 中的位置与职责
3. 定义联系人权限模型如何影响联系人解析与信息披露
4. 定义联系人解析失败、歧义、权限不足时的 `run.status` 与 `truth` 行为

本设计不覆盖：

- 联系人管理后台 UI
- 联系人批量导入
- 复杂组织 RBAC
- 客户应用级管理面权限
- 向量检索或复杂自然语言实体识别模型

## 一、Contact 的运行时角色拆分

在引入联系人之后，`Contact` 不能只被理解为单一泛化对象，而应区分至少两个运行时角色：

### 1. `currentContact`

表示当前正在与 Agent 交互的联系人。

它负责：

- 当前消息发起
- 当前对话归属
- 当前联系人私有记忆
- 当前消息窗口历史

### 2. `targetContact`

表示当前消息中被解析为任务目标、投递目标或动作目标的联系人。

它负责：

- 任务作用对象
- 工具执行目标
- 联系人属性来源，例如邮箱、通知地址等

### 核心结论

- `currentContact` 属于 runtime 一级上下文对象
- `targetContact` 不属于一级上下文对象
- `targetContact` 属于消息理解与执行准备阶段的解析结果

## 二、为什么 Contact Resolution 属于 Runtime

`contact resolution` 不应属于 `Kernel`，而应属于 `Runtime`。

### 原因

`Kernel` 负责：

- 理解用户意图
- 输出结构化判断
- 输出草稿建议

`Runtime` 负责：

- 加载真实上下文
- 查系统真实数据
- 做对象绑定
- 处理歧义
- 准备可执行输入

“把消息中的 `xxx` 映射成 Agent 通讯录中的真实联系人，并读取邮箱 `xxx.com`” 这件事，本质上是：

- 读取系统真实数据
- 做实体匹配
- 处理重名与歧义
- 返回可执行引用

因此它属于 `Runtime`。

## 三、Contact Resolution 在 Runtime 主链路中的位置

### 推荐顺序

建议 `contact-resolver` 位于：

- `intent decision` 之后
- `draft builder` 之前

推荐主链路：

1. `input-router`
2. `context-loader`
3. `intent-decision`
4. `contact-resolver`（按需）
5. `contact-access-policy`
6. `draft-builder`
7. `executor`
8. `truth-renderer`
9. `run-recorder`

### 为什么不在 `intent decision` 之前

不是每条消息都需要联系人解析。

如果一上来就先解析联系人，会导致：

- 普通闲聊也去查通讯录
- 不知道当前解析的是任务目标、投递目标还是普通提及
- 容易过度解析无关名字

### 为什么不在 `draft builder` 之后

很多动作型草稿在构建时就需要知道目标联系人是谁。

例如：

- 创建定时发送任务
- 选择 `email.send`
- 从 `targetContact` 上读取邮箱

如果联系人解析过晚，草稿只能停留在模糊文本层。

## 四、Contact Resolver 的职责边界

### `contact-resolver` 负责

- 从消息中识别联系人引用
- 在 Agent 通讯录中匹配候选联系人
- 判断是否唯一命中
- 判断目标联系人是否具备执行所需最小字段
- 返回结构化解析结果

### `contact-resolver` 不负责

- 直接创建任务
- 直接调用工具
- 决定最终 truth
- 决定最终用户回复文案
- 决定当前联系人是否有权使用该联系人

后者属于：

- `contact-access-policy`

## 五、Contact Resolver 输入输出契约

## 输入

`contact-resolver` 的输入应聚焦于解析请求，而不是整套巨大上下文。

建议至少包含：

- `agentId`
- `currentContactId`
- `message`
- `resolutionPurpose`

其中 `resolutionPurpose` 可用于区分：

- `task_target`
- `delivery_target`
- `mentioned_contact`

## 输出

`contact-resolver` 不应只返回一个联系人或 `null`，而应返回结构化解析结果。

建议至少包含：

- `status`
- `matches`
- `selectedContact`
- `missingRequirements`
- `clarificationMessage`

### 建议状态

- `resolved`
- `not_found`
- `ambiguous`
- `incomplete`

### `resolved`

含义：

- 唯一命中
- 且满足当前执行所需最小字段

### `not_found`

含义：

- 通讯录中没有可匹配联系人

### `ambiguous`

含义：

- 匹配到多个候选联系人
- 不能自动选择

### `incomplete`

含义：

- 联系人能找到
- 但缺少执行所需关键字段

例如：

- 任务需要邮件发送
- 联系人存在
- 但没有邮箱地址

## 六、Contact Access Policy

在你的体系里，一个联系人默认没有直接可见其他联系人的权利。

因此，联系人解析结果不能直接暴露给当前联系人，而必须先经过一层：

- `contact-access-policy`

### 这层要解决的问题

即使系统内部成功解析到目标联系人，也仍要判断：

- 当前联系人是否有权引用其他联系人
- 当前联系人是否有权知道对方存在
- 当前联系人是否有权看到对方的具体身份信息
- 当前联系人是否可以把对方作为任务目标或投递目标

### 核心原则

- `Contact` 是 Agent 的核心对象
- 但联系人信息不是默认对所有联系人开放的资源

## 七、联系人权限模型

### 设计原则

联系人不只是服务对象，还应是一个带权限边界的运行主体。

这组权限由：

- Agent 创建者

负责配置和管理。

### v1 最小权限集合

建议联系人权限至少包含以下几项：

- `chat_use_self`
- `memory_use_self`
- `task_create_self`
- `target_other_contacts`
- `view_other_contacts`

### 各权限语义

#### `chat_use_self`

允许该联系人与 Agent 对话。

#### `memory_use_self`

允许 runtime 在该联系人场景中读取和使用其私有记忆。

#### `task_create_self`

允许该联系人通过对话创建长期任务。

#### `target_other_contacts`

允许该联系人将其他联系人作为任务目标、投递目标或动作目标。

#### `view_other_contacts`

允许该联系人感知其他联系人的存在或身份信息。

### 默认策略

默认仅授予最小权限：

- `chat_use_self`
- 可选 `memory_use_self`

默认不授予：

- `task_create_self`
- `target_other_contacts`
- `view_other_contacts`

## 八、`target_other_contacts` 与 `view_other_contacts` 的组合行为

### 1. 两者都没有

当前联系人：

- 不能把其他联系人作为任务目标
- 不能知道其他联系人是否存在

当用户说：

- “每天给 xxx 发日报”

系统应：

- 直接判定当前无权引用其他联系人
- 不披露是否存在 `xxx`
- 不执行后续联系人解析披露

### 2. 只有 `target_other_contacts`

当前联系人：

- 可以让 Agent 对其他联系人执行动作
- 但不能查看其他联系人详情

这时系统可以：

- 在内部解析目标联系人
- 若唯一命中，可继续执行

但在对外反馈中：

- 不能列出联系人候选详情
- 不能披露邮箱等敏感信息

若歧义：

- 只能提示目标不明确
- 不能展示全部候选详情

### 3. 只有 `view_other_contacts`

当前联系人：

- 可以感知其他联系人
- 但不能对他们发起任务或动作

因此：

- 可见不等于可操作

当消息试图让 Agent 对其他联系人执行动作时，应直接阻断。

### 4. 两者都有

当前联系人：

- 可以引用其他联系人
- 可以感知其他联系人的身份信息

这时可完整进入：

- 联系人目标解析
- 候选联系人澄清
- 后续任务或工具执行

## 九、解析失败与权限不足时的运行状态

### 设计原则

对于运行时业务权限不足，不应一律视为系统错误。

应区分：

- 可通过补充信息继续的场景
- 明确被规则禁止的场景

### 1. 可补充信息继续

例如：

- 联系人重名歧义
- 联系人缺少邮箱
- 目标联系人不够明确

建议：

- `run.status = awaiting_clarification`
- `truth.state = 未完成`

### 2. 明确权限不足或规则禁止

例如：

- 当前联系人没有 `target_other_contacts`
- 当前联系人没有 `task_create_self`

建议：

- `run.status = blocked`
- `truth.state = 未完成`

### 核心区别

- `awaiting_clarification`
  表示还可以通过补充信息继续
- `blocked`
  表示规则明确不允许继续

## 十、对外反馈原则

### `contact-resolver` 不直接决定用户可见反馈

解析层只负责：

- 找到候选
- 判断状态

真正能告诉当前联系人的内容，需要再经过：

- `contact-access-policy`

### 反馈裁剪原则

如果当前联系人没有 `view_other_contacts`：

- 不应直接列出候选联系人详情
- 不应直接暴露邮箱
- 不应直接暴露通讯录存在性细节

如果有 `view_other_contacts`：

- 可在澄清中展示必要的候选身份信息

## 十一、设计结论

这套设计最终确定了以下原则：

1. 在只有外部消息场景的 Agent OS 中，不再保留独立 `actor` 核心概念。
2. `currentContact` 是 runtime 的唯一人物主体。
3. `targetContact` 属于 Runtime 的实体解析结果，不属于一级上下文对象。
4. `contact-resolver` 属于 Runtime，不属于 Kernel。
5. `contact-resolver` 应在 `intent decision` 之后、`draft builder` 之前执行。
6. 联系人解析结果必须经过 `contact-access-policy` 才能进入执行或反馈。
7. 联系人默认没有其他联系人的直接可见权。
8. 联系人权限由 Agent 创建者配置。
9. 权限不足场景不是系统错误，而是结构化未完成状态。
10. “可补充继续”和“明确禁止”必须分别落到 `awaiting_clarification` 与 `blocked`。

一句话总结：

- `Contact Resolution` 不是简单的名字查找，而是 Agent Runtime 中“目标联系人解析 + 联系人权限裁剪 + 可执行目标绑定”的关键中间层。
