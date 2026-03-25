# Agent OS Core Runtime Contract

## 背景

在 `agent-os-core` 的边界定义中，已经明确：

- `agent-os-core` 是独立于 UI、route、auth、db 的领域运行内核
- core 的主骨架必须保留 `kernel + runtime` 两层
- core 的唯一主流程是：
  - `loadContext`
  - `decideIntent`
  - `resolveEntities`
  - `enforcePolicy`
  - `buildDraft`
  - `execute`
  - `renderTruth`
  - `emitOutcome`
- 当前系统只考虑外部消息场景
- `Agent API Key` 不进入 core
- `currentContact` 是 runtime 的唯一人物主体
- `targetContact` 是 runtime 中的实体解析结果，不是一级上下文对象

在这个前提下，需要定义一份稳定的 runtime contract，作为：

- contracts 层的设计依据
- kernel / runtime 模块边界依据
- 后续代码骨架与测试的统一标准

## 设计目标

本设计要明确：

1. `RuntimeInput` 的最小结构
2. `RuntimeOutput` 的最小结构
3. `kernel` 与 `runtime` 的函数边界
4. machine-readable 状态与原因表达方式
5. 哪些内容绝不进入 runtime contract

本设计不覆盖：

- HTTP request / response DTO
- SSE / stream 事件协议
- 数据库存储结构
- Next.js route contract
- UI 展示文案

## 一、设计原则

### 1. Runtime Contract 只表达领域输入输出

runtime contract 必须只表达：

- 领域对象快照
- 领域状态
- 结构化决策结果
- 结构化执行结果

不表达：

- 页面展示模型
- 中文标签
- HTTP/SSE 包装
- 数据库行结构

### 2. Runtime Contract 必须 machine-readable

所有状态、类型、原因字段都必须使用英文 code。

不允许在 contract 中直接使用：

- 中文 truth state
- 中文 run status
- 面向用户的自然语言 reason

### 3. Runtime Contract 必须支持 kernel / runtime 解耦

contract 需要足够清楚地支持：

- `kernel` 负责认知判断
- `runtime` 负责确定性执行

因此 contract 不能把两者的职责混在一起。

### 4. Runtime Contract 必须以 Contact 为核心主体

在当前外部消息场景下：

- `currentContact` 是唯一人物主体
- 不存在独立 `actor`
- `targetContact` 属于实体解析结果，而不是一级输入上下文

## 二、RuntimeInput

`RuntimeInput` 是一次 Agent runtime 运行的最小输入单元。

它应只包含以下对象。

### 1. `agent`

表示当前运行归属的 Agent。

最小要求：

- `id`
- `status`
- 可选 `name`
- 可选 `metadata`

### 2. `persona`

表示当前 Agent 生效中的结构化岗位人格。

最小要求：

- `identity`
- `responsibilities`
- `focusAreas`
- 可选 `rulesSummary`
- 可选 `memoryPreferences`

### 3. `currentContact`

表示当前正在与 Agent 交互的联系人。

最小要求：

- `id`
- `name`
- `status`
- `permissions`
- 可选 `notes`
- 可选 `metadata`

### 4. `message`

表示本次运行的直接输入内容。

最小要求：

- `content`

当前阶段不需要在 core 中引入：

- message id
- message bubble metadata
- route DTO 字段

### 5. `memory`

表示本次运行可读取的 memory 快照。

固定分为两部分：

- `agentMemories`
- `contactMemories`

原则：

- `agentMemories` 表示共享记忆
- `contactMemories` 只表示当前 `currentContact` 的私有记忆

### 6. `toolCapabilities`

表示当前运行可使用的能力子集。

这里表达的是 capability，不是 marketplace tool card。

### 7. `trigger`

表示本次运行触发来源。

当前阶段建议至少支持：

- `message`
- `task`
- `event`

## 三、RuntimeInput 不应包含什么

以下内容不应进入 `RuntimeInput`：

### 1. `Agent API Key`

原因：

- 它属于接口鉴权层
- 不属于 core
- 不参与 Agent 行为语义

### 2. `conversation`

原因：

- `Conversation` 不是 core 一级对象
- 它只是外层对话线程容器
- 不应主导 runtime 输入

### 3. `viewer/admin`

原因：

- 这是产品/控制台语义
- 不属于外部消息场景 core

### 4. localized text

原因：

- contract 只表达结构化输入
- 不表达面向用户的显示文本

## 四、RuntimeOutput

`RuntimeOutput` 是一次 runtime 执行的统一结构化结果。

它应至少包含：

- `intent`
- `resolvedContacts`
- `draft`
- `executionResult`
- `truth`
- `memorySuggestions`
- `runOutcome`

### 1. `intent`

表示本次输入被判断为何种意图。

最小要求：

- `type`
- 可选 `goal`

### 2. `resolvedContacts`

表示实体解析阶段的联系人解析结果。

用途：

- 表达是否识别出 `targetContact`
- 表达解析状态
- 为后续 draft / execute / truth 提供支撑

### 3. `draft`

表示本次运行构建出的结构化草稿。

第一阶段最少支持：

- `none`
- `task`
- `identity`
- `action`

### 4. `executionResult`

表示 runtime 的确定性执行结果。

最小要求：

- `status`
- `summaryCode`
- 可选 `affectedTaskId`
- 可选 `affectedContactId`
- `usedToolCapabilityCodes`
- 可选 `payload`

### 5. `truth`

表示对本次运行结果的可信语义表达。

最小要求：

- `state`
- `reasonCode`
- 可选 `summary`

注意：

- 这里的 `summary` 不是 UI 文案
- 它是 machine-facing 或 adapter-facing 摘要

### 6. `memorySuggestions`

表示运行完成后建议写入的 memory 候选。

注意：

- 它是建议，不等于持久化已经发生
- 持久化属于外层 application / infra 层

### 7. `runOutcome`

表示一次运行的总结果对象。

第一阶段允许 `RuntimeOutput` 直接等于 `RunOutcome`，不额外再做一层复杂包装。

## 五、Machine-Readable 状态系统

runtime contract 需要一组稳定的英文状态码。

### 1. Truth State

建议至少支持：

- `understood`
- `drafted`
- `created`
- `executed`
- `incomplete`

### 2. Run Status

建议至少支持：

- `completed`
- `awaiting_clarification`
- `blocked`
- `failed`

### 3. Intent Type

建议至少支持：

- `conversation`
- `task_create`
- `task_update`
- `identity_update`
- `action_execute`
- `clarification`

### 4. Draft Type

建议至少支持：

- `none`
- `task`
- `identity`
- `action`

### 5. Memory Scope

只允许：

- `agent`
- `contact`

### 6. Contact Resolution Status

建议至少支持：

- `resolved`
- `not_found`
- `ambiguous`
- `incomplete`

## 六、Kernel Contract

`kernel` 只做认知判断，不做真实世界副作用。

### 1. `decideIntent`

职责：

- 读取 `RuntimeInput`
- 判断当前输入意图

输出：

- `IntentDecision`

不负责：

- 查询联系人
- 校验权限
- 调工具
- 写任务

### 2. `buildDraft`

职责：

- 基于 `RuntimeInput + Intent + ResolvedEntities`
- 生成结构化草稿

输出：

- `RuntimeDraft`

不负责：

- 执行草稿
- 判断最终是否允许执行

### 3. `postAction`

职责：

- 基于执行结果提供后置语义补充
- 输出 truth hint 与 memory suggestions

输出：

- `truthHint`
- `memorySuggestions`

不负责：

- 直接持久化 memory
- 直接输出 UI 回复文案

## 七、Runtime Contract

`runtime` 负责确定性执行主链路。

### 1. `loadContext`

职责：

- 接收并标准化 `RuntimeInput`
- 准备统一运行上下文

### 2. `resolveContacts`

职责：

- 在需要时解析消息中的 `targetContact`
- 产出联系人解析结果

注意：

- 这一步属于 runtime，不属于 kernel

### 3. `enforcePolicy`

职责：

- 根据联系人权限、task 规则、tool capability 规则进行判定
- 产出 machine-readable 的 policy result

该阶段必须支持区分：

- `awaiting_clarification`
- `blocked`

### 4. `execute`

职责：

- 将草稿推进为结构化执行结果
- 形成 `ExecutionResult`

### 5. `renderTruth`

职责：

- 基于 policy result、execution result、truth hint
- 统一生成 `Truth`

### 6. `emitOutcome`

职责：

- 汇总 intent、resolvedContacts、draft、executionResult、truth、memorySuggestions
- 生成统一 `RuntimeOutput`

## 八、Runtime 主链路

`agent-os-core` 的唯一 runtime 主链路应固定为：

1. `loadContext`
2. `decideIntent`
3. `resolveContacts`
4. `enforcePolicy`
5. `buildDraft`
6. `execute`
7. `postAction`
8. `renderTruth`
9. `emitOutcome`

### 原则

- 新能力必须挂在这条链路上
- 不允许在 route、service 或 adapter 中绕开 core 主链路另写快捷逻辑

## 九、Contact Resolution 与 Policy 的约束

### 1. `currentContact`

属于 runtime 一级上下文对象。

### 2. `targetContact`

属于 runtime 中的实体解析结果。

### 3. Contact Resolution

解析层必须只在意图需要时触发，不应无条件运行。

### 4. Contact Access Policy

当前联系人默认不应天然具备：

- 引用其他联系人
- 查看其他联系人信息

是否允许，应通过 `permissions` 明确控制。

## 十、Contract 明确排除的内容

runtime contract 绝不直接承载以下内容：

- 中文 truth 文案
- 页面卡片标题
- route request / response schema
- SSE `message_delta`
- control panel quick view
- admin viewer capability model
- API Key 信息
- Drizzle row type

## 十一、第一阶段实施建议

在代码实现上，建议按以下顺序落地：

1. 先实现 contracts
2. 再实现 kernel 接口
3. 再实现 runtime 主链路骨架
4. 再实现 resolver 与 policy
5. 最后实现最小 execution 与 truth 渲染

## 结论

`agent-os-core` 的 runtime contract 应以：

- `currentContact` 为唯一人物主体
- `kernel + runtime` 两层为主骨架
- machine-readable 状态系统为统一表达
- `intent / resolvedContacts / draft / executionResult / truth / memorySuggestions / runOutcome`
  为统一结果结构

只有先把这份 contract 定稳，后续代码实现、测试、adapter 和基础设施接入才不会反复摇摆。
