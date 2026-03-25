# 企业数字员工 Agent OS vNext 设计

> Status: Archived
> Superseded by:
> - [2026-03-25-agent-os-architecture-overview.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-os-architecture-overview.md)
> - [2026-03-25-agent-os-technical-design-review.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-os-technical-design-review.md)

## 设计前提

本设计采用 `clean slate` 原则：

- 不以当前系统中已存在的日报审核 Agent 为中心
- 不以当前已有页面、路由、数据表、功能入口作为设计边界
- 不把任何既有场景视为架构中心

本设计只回答一个问题：

- 如果今天从 0 开始设计一套面向生产环境的企业数字员工 Agent OS，它应当是什么样子

现有实现只能作为未来可复用资产，而不能反向约束产品与技术架构。

## 产品定位

企业数字员工不是单一功能 Agent，也不是一组拼装出来的自动化流程，而是一个长期存在、可被管理、可被委派工作、可持续学习和输出的组织级智能体。

它具备：

- 身份
- 岗位职责
- 表达风格
- 可用工具
- 长期记忆
- 长期任务
- 对全员服务的对话入口

它既不是“聊天机器人”，也不是“工作流页面”，而是一个可持续承担岗位工作的数字员工。

## 双中心原则

企业数字员工 Agent OS vNext 采用双中心设计。

### 对用户的产品中心：数字员工

用户理解的是：

- 企业里有多个数字员工
- 我可以进入某个数字员工，与它协作
- 管理员可以塑造它、指挥它
- 普通成员可以使用它、向它提问、请求分析

因此产品主入口应围绕：

- 数字员工目录
- 数字员工对话
- 数字员工详情
- 数字员工任务
- 数字员工治理

### 对系统的技术中心：Runtime Engine

系统真正管理的是：

- 任务
- 运行
- 工具
- 记忆
- 权限
- 状态
- 审计

因此技术中枢不应是某个 chat route，也不应是某个模板功能，而应是：

- `Digital Employee Runtime Engine`

一句话概括：

- 前台看见的是数字员工
- 后台真正运行的是 Runtime Engine

## 核心对象模型

生产级企业数字员工 Agent OS 建议围绕以下六个核心对象构建：

### 1. `DigitalEmployee`

数字员工本体。

它回答：

- 这个数字员工是谁
- 属于哪个组织
- 是否启用
- 当前谁能管理它
- 用户如何进入它

### 2. `Persona`

数字员工的结构化岗位档案，而不是一段模糊的人设 prompt。

它回答：

- 它是谁
- 它长期负责什么
- 它以什么方式表达
- 它能用什么工具
- 它遵守什么管理规则

### 3. `Task`

数字员工被长期委派去做的工作。

它回答：

- 这个数字员工持续被要求做什么
- 何时执行
- 面向谁
- 使用哪些工具

### 4. `Memory`

数字员工的可治理长期认知层。

它回答：

- 这个数字员工长期学会了什么
- 它记住了哪些对未来判断有价值的事实和观察

### 5. `Tool`

数字员工的行动手段集合。

它回答：

- 它可以通过什么方式完成工作
- 哪些工具能读，哪些工具能写，哪些只能先草稿后执行

### 6. `Run`

每次真实运行的执行记录。

它回答：

- 这次数字员工到底做了什么
- 用了哪些工具
- 结果如何
- 是否成功
- 是否产生外部副作用

## 对象关系

核心关系建议如下：

- `DigitalEmployee`
  - 拥有一个当前 `Persona`
  - 拥有多个 `Task`
  - 拥有一个可检索的 `Memory`
  - 拥有一个可用 `Tool` 子集
  - 产生多个 `Run`

进一步关系：

- `Task` 触发 `Run`
- `Run` 读取 `Memory`
- `Run` 调用 `Tool`
- `Run` 的结果可能写回 `Memory`
- `Persona` 影响 `Run` 的判断和表达

因此真正的技术核心不是“对话页面”，而是：

- `Run` 如何在 `Persona`、`Task`、`Memory`、`Tool` 之间流转

## Persona 模型

数字员工的个体设定建议建模为结构化岗位档案，而不是单一人格文本。

### 首版优先级顺序

首版个体设定的权重建议为：

1. 职责
2. 管理规则
3. 工具权限
4. 身份
5. 记忆策略
6. 表达风格

这意味着首版优先保证数字员工“有岗位边界、能承担职责”，而不是先把它做成一个很会表演的人格体。

### 建议字段

首版建议 `Persona` 至少包含：

- `name`
- `identity`
- `responsibilities`
- `focusAreas`
- `communicationStyle`
- `adminRules`
- `enabledTools`
- `memoryPreferences`

### 字段解释

#### `identity`

短文本字段，用来定义“它是谁”。

例如：

- 销售管理助理
- 组织运营观察员
- HR 洞察专员

#### `responsibilities`

结构化数组，用来表达它长期负责什么。

例如：

- 观察销售团队执行质量
- 识别持续性风险项
- 为管理层输出阶段性洞察

#### `focusAreas`

职责的聚焦方向。

例如：

- 日报质量
- 风险跟踪
- 团队趋势

#### `communicationStyle`

弱权重字段，只影响表达方式，不影响决策原则。

它可以影响：

- 更直接还是更委婉
- 更简洁还是更解释型
- 更鼓励还是更中性

它不应影响：

- 是否越权
- 是否创建任务
- 是否调用高风险工具
- 是否写入长期记忆

#### `adminRules`

用于描述管理员对该数字员工拥有哪些管理能力，例如：

- 可修改身份
- 可修改职责
- 可创建、修改、暂停长期任务
- 普通成员不可修改设定

这里表达的是行为边界，不是具体管理员 ID 列表。

#### `enabledTools`

表示该数字员工可用的工具子集。工具不应天然全量开放，而应成为岗位定义的一部分。

#### `memoryPreferences`

表示该数字员工更偏向保留哪些长期信息，例如：

- 更关注组织趋势
- 更关注个人状态变化
- 更关注任务完成质量

### 与运行时上下文的边界

以下信息不应放进 `Persona` 本体，而应由系统在运行时提供：

- `adminUserIds`
- `currentUserRole`
- `orgScope`

也就是说：

- `Persona` 定义“这个数字员工是什么岗位画像”
- 运行时上下文定义“当前是谁在和它交互，以及他现在能做什么”

## Agent OS Kernel

`Agent OS Kernel` 是底层思维内核，负责：

- 统一系统提示词
- 意图分类协议
- 追问原则
- 工具使用原则
- 记忆使用原则
- 表达真相原则

它解决的是：

- 这个数字员工怎么思考

它不负责：

- 直接落库
- 直接创建任务
- 直接执行高风险工具
- 直接承诺系统已完成某动作

### Hybrid Kernel 原则

首版 `Agent OS Kernel` 不应被理解成单一 prompt 文件，而应采用 `Hybrid Kernel` 设计：

- 模型负责理解与判断
- 系统负责边界与约束
- 两者共同构成数字员工的认知内核

首版建议将 Kernel 拆成四层：

1. `Prompt Layer`
   - 统一系统提示词
   - 个体设定注入
   - 工具能力说明注入
   - 记忆摘要注入
   - 当前上下文注入
2. `Protocol Layer`
   - 意图分类协议
   - 设定修改草稿协议
   - 长期任务草稿协议
   - 工具动作草稿协议
3. `Policy Layer`
   - 哪类意图需要管理员
   - 哪类动作必须草稿化
   - 哪类工具不能直接执行
   - 哪些表达必须带状态标签
   - 哪些记忆不允许写入
4. `Decision Interface`
   - 向 Runtime 暴露统一判断接口

这意味着 Kernel 的本质不是“一个 prompt”，而是：

- 统一思维规则
- 结构化判断协议
- 产品边界规则
- 对 Runtime 暴露的认知接口

### Kernel 与 Runtime 的数据契约

Kernel 不应直接返回“最终聊天回复”，而应向 Runtime 返回结构化判断结果。

首版建议 Runtime 与 Kernel 之间通过如下决策对象交互：

- `IntentDecision`
- `ActionDraft`
- `TruthStateRecommendation`
- `MemoryWriteRecommendation`

建议抽象为统一封装对象：

```ts
type KernelDecisionEnvelope = {
  intent: IntentDecision;
  draft: ActionDraft | null;
  truthState: TruthStateRecommendation;
  memoryWrite: MemoryWriteRecommendation | null;
};
```

原则是：

- Kernel 输出结构化判断
- Runtime 负责真实执行闭环

也就是说：

- Kernel 提建议
- Runtime 做裁决并执行

### Kernel 内部决策方式

首版不建议“一次模型调用产出完整 envelope”，而建议采用分阶段决策。

推荐至少拆成两阶段，理想情况为三阶段：

#### Phase 1：Intent Decision

先只判断：

- 当前消息是什么意图
- 是否需要管理员
- 是否需要记忆
- 是否需要工具
- 是否需要追问

#### Phase 2：Action Draft

只有当 Runtime 判断：

- 权限允许
- 确实需要动作
- 信息足够

时，再生成：

- `IdentityUpdateDraft`
- `TaskDelegationDraft`
- `ToolActionDraft`

#### Phase 3：Post-Action Reasoning

动作执行后，再决定：

- 最终 `truthState`
- 是否值得写入长期记忆
- 最终对用户如何表达

### 首版建议

如果要进一步收敛复杂度，首版最小可行拆法为：

1. `IntentDecision`
2. `ActionDraft + TruthStateRecommendation + MemoryWriteRecommendation`

也就是：

- 先分类
- 再在权限与上下文确认后生成后续决策

## Runtime Engine

`Digital Employee Runtime Engine` 是系统的技术中枢，负责把 OS 的判断变成真实系统行为。

它解决的是：

- 这个数字员工怎么行动

### Runtime Engine 职责

至少负责以下能力：

1. 接收输入
2. 加载运行上下文
3. 调用 Agent OS 做决策
4. 做权限与策略校验
5. 执行动作
6. 记录运行状态
7. 产出最终结果

### Runtime 内部模块建议

#### `input-router`

负责接住不同入口：

- chat
- cron
- webhook
- manual trigger

并统一为 Runtime 请求对象。

#### `context-loader`

负责加载一次运行所需的上下文：

- 当前数字员工
- 当前 Persona
- 当前用户身份
- 当前任务上下文
- 当前可用工具
- 当前相关记忆

#### `os-decision`

负责调用 Agent OS：

- 组装 prompt
- 识别意图
- 判断是否需要追问
- 判断是否需要记忆和工具

该层只输出判断结果，不直接执行。

#### `policy-guard`

负责系统级策略和权限校验，例如：

- 当前用户是否为管理员
- 是否允许修改设定
- 是否允许创建长期任务
- 是否允许调用高风险工具
- 是否允许访问敏感数据

#### `draft-builder`

负责把自然语言理解转成结构化动作草稿，例如：

- `IdentityUpdateDraft`
- `TaskDelegationDraft`
- `ToolActionDraft`

这是自然语言与系统动作之间的桥。

#### `executor`

负责真实系统动作执行，例如：

- 更新设定
- 创建任务
- 调工具
- 写记忆

#### `truth-renderer`

负责将系统真实状态翻译为用户可读回复。

#### `run-recorder`

负责记录：

- 谁触发了这次运行
- OS 如何理解
- 生成了什么草稿
- 执行了什么动作
- 最终结果是什么

## 轻量编排层与运行时引擎

vNext 架构目标应是 Runtime Engine，但首版实现可以先做轻量编排层。

### 轻量编排层

特点：

- 面向单次请求
- 更关注“收到一句话后怎么处理”
- 适合聊天、查询、单次执行

### 运行时引擎

特点：

- 面向长期存在的数字员工
- 更关注任务的生命周期管理
- 会涉及：
  - 调度
  - 重试
  - 恢复
  - 执行状态机
  - 长期运行状态

### 首版建议

- 实现上可先做轻量编排层
- 但边界设计必须按未来 Runtime Engine 方式拆分

首版建议优先拆出：

- `os-decision`
- `policy-guard`
- `draft-builder`
- `executor`
- `truth-renderer`
- `run-recorder`

暂不急于实现：

- 完整任务状态机
- 失败恢复
- 多步工具链
- 通用工作流引擎

## Task 与 Run 的关系模型

生产级数字员工系统中，`Task` 与 `Run` 不能混为同一个对象。

建议定义为：

- `Task` 是长期委派对象
- `Run` 是一次具体运行实例

### 基本关系

首版建议采用：

- 一个 `Task` 对应多个 `Run`
- 一个 `Run` 最多归属于一个 `Task`
- 允许存在不属于任何 `Task` 的 `Run`

这意味着：

- 定时触发、条件触发、显式执行已有任务，会形成带 `taskId` 的 `Run`
- 普通成员即时提问、一次性分析、临时对话操作，也应形成 `Run`，但可以没有 `taskId`

### `Task` 的职责

`Task` 不负责承载一次执行的所有细节，而是负责定义：

- 目标
- 触发方式
- 调度规则
- 目标对象
- 输出方式
- 所需工具
- 当前状态
- 最近执行情况摘要

它更像一张长期工作委派单。

### `Run` 的职责

`Run` 负责承载一次真实执行的细节：

- 触发来源
- 输入
- 上下文
- 当次读取的记忆
- 当次使用的工具
- 当次生成的草稿
- 最终状态
- 最终输出
- 错误原因

它更像长期任务在某个时间点上的一次实例。

## Run 状态机模型

生产级 Runtime 不应只记录“有没有回复”，而应知道一次运行当前处于什么阶段。

### 首版建议状态

首版建议 `Run` 至少具备以下状态：

- `received`
- `context_loaded`
- `intent_decided`
- `awaiting_clarification`
- `draft_ready`
- `executing`
- `completed`
- `failed`

### 状态含义

- `received`
  - 输入已进入 Runtime
- `context_loaded`
  - Persona、权限、工具、记忆等上下文已加载
- `intent_decided`
  - Kernel 已完成第一阶段意图判断
- `awaiting_clarification`
  - 缺关键条件，等待用户补充
- `draft_ready`
  - 已生成结构化草稿，但尚未执行真实动作
- `executing`
  - 正在执行系统动作或工具动作
- `completed`
  - 已完成并返回最终结果
- `failed`
  - 执行失败，需记录原因

### 与真相表达的关系

用户看到的状态标签不应直接等于内部运行状态，但两者必须存在明确映射关系。

例如：

- `awaiting_clarification`
  - 用户表达通常为 `未完成`
- `draft_ready`
  - 用户表达通常为 `已生成草稿`
- `completed`
  - 用户表达可能是 `已创建` 或 `已执行`

### 首版实现建议

首版建议：

- 设计上按状态机来
- 实现上先使用明确枚举状态和状态迁移函数
- 不急于做通用状态机框架

## Task 生命周期状态模型

长期任务本身也应具备自己的生命周期状态，而不只是一个配置对象。

### 首版建议状态

建议 `Task` 至少具备以下状态：

- `draft`
- `active`
- `paused`
- `blocked`
- `completed`
- `archived`

### 状态含义

- `draft`
  - 任务草稿已形成，但尚未成为正式任务
- `active`
  - 任务已生效，会按规则触发
- `paused`
  - 任务保留，但暂时不执行
- `blocked`
  - 因关键条件缺失暂时无法执行
- `completed`
  - 一次性任务或有限任务已经完成
- `archived`
  - 历史任务，保留但不再启用

### 设计原则

- `Task` 状态表示长期对象当前能否继续工作
- `Run` 状态表示某次具体执行是否成功
- 二者不能混为一体

## 权限治理

生产级数字员工必须具备清晰的权限治理。

至少要治理清楚：

- 谁能创建数字员工
- 谁能管理某个数字员工
- 谁能使用某个数字员工
- 谁能查看哪些任务
- 谁能查看哪些输出
- 谁能触发哪些高风险动作

权限治理需要至少区分：

- 使用权限
- 管理权限
- 数据可见范围
- 高风险动作授权范围

### 管理员权限细分模型

首版不建议只保留一个粗粒度的“管理员”概念。  
更合理的方式是：

- 产品上可以先叫“管理员”
- 系统底层应按能力集合进行控制

首版建议至少区分以下管理能力：

1. `persona_manage`
   - 修改身份
   - 修改职责
   - 修改 focus areas
   - 修改 communication style
   - 修改管理规则
2. `task_manage`
   - 创建任务
   - 修改任务
   - 暂停 / 恢复任务
   - 删除 / 归档任务
   - 手动触发任务
3. `tool_manage`
   - 启用 / 禁用工具
   - 调整工具模式
   - 修改工具 scope / constraints
4. `memory_manage`
   - 查看关键长期记忆
   - 更正记忆
   - 撤销记忆
   - 调整记忆偏好
5. `use`
   - 与数字员工对话
   - 请求分析
   - 请求即时帮助

### 首版角色与能力映射建议

首版可采用两层模型：

#### 角色层

- `owner_admin`
- `employee_admin`
- `member`

#### 能力层

- `persona_manage`
- `task_manage`
- `tool_manage`
- `memory_manage`
- `use`

默认映射建议：

- `owner_admin`
  - 拥有全部能力
- `employee_admin`
  - 首版默认也可拥有全部管理能力，但模型上允许后续裁剪
- `member`
  - 仅拥有 `use`

### 设计原则

管理员身份应是“角色入口”，真正的权限控制应是“能力集合”。

## 数据可见范围模型

首版建议采用：

- 同一个数字员工拥有统一认知
- 但面对不同用户时，按当前用户的可见范围裁剪输出

也就是说：

- 数字员工的大脑是统一的
- 数字员工的输出口径是分层的

### 核心原则

数字员工可以“知道得更多”，但不能“说得超过当前用户应知道的范围”。

因此：

- 认知层可以基于组织级信息形成统一理解
- 输出层必须经过当前用户可见范围裁剪

### 首版可见范围层级

首版建议至少区分四层：

1. `self`
   - 仅可见与当前用户自己直接相关的内容
2. `team`
   - 可见自己团队 / 部门范围
3. `org_summary`
   - 可见组织级汇总，但不一定可见明细
4. `org_detail`
   - 可见组织级明细

### 对系统的影响

这套可见范围模型会直接影响：

- `Memory` 检索范围
- 查询型 `ToolCapability` 的 scope
- 分析结果的输出粒度
- truth state 下的表达方式

例如，在某些场景下，系统不应表达为“我查不到”，而应表达为“我不能向你披露这部分内容”。

### 首版实现建议

首版建议以角色驱动为主：

- 普通成员
- 团队负责人 / 主管
- HR
- 企业管理员

后续再演进为更细粒度的资源授权模型。

## 任务治理

长期任务一旦存在，就必须可治理。

至少需要支持：

- 创建
- 修改
- 暂停
- 删除
- 启用 / 禁用
- 查看最近执行情况
- 失败状态管理

## 记忆治理

数字员工的长期记忆必须可治理，而不是自动堆积。

至少需要支持：

- 写入门槛
- 更正
- 撤销
- 过期
- 复审
- 可见范围控制

## 运行治理

每一次运行都必须可追踪。

至少应记录：

- 谁触发
- 何时触发
- 来源是什么
- 读了哪些记忆
- 调了哪些工具
- 生成了哪些草稿
- 执行了哪些动作
- 最终结果是什么

## 表达治理

生产级数字员工必须具备表达真相机制，确保它的表达与系统真实状态一致。

### 核心目标

- 主动
- 自然
- 不虚假承诺

### 首版状态标签

建议对所有涉及系统状态变化或工具执行的回复，增加明确状态标签：

1. `已理解`
2. `已生成草稿`
3. `已创建`
4. `已执行`
5. `未完成`

### 适用范围

以下回复必须带状态标签：

- 设定修改
- 长期任务创建或修改
- 工具执行
- 任何会改变系统状态或产生外部副作用的动作

纯分析、纯问答、纯建议类回复可以不带标签。

### 模型与系统职责分工

- 模型负责：
  - 理解
  - 建议
  - 草稿内容
  - 解释文案
- 系统负责：
  - 决定最终状态标签
  - 确认是否可以说“已创建”
  - 确认是否可以说“已执行”

## 工具体系

工具不应被建模为简单函数列表，而应是数字员工的岗位能力集合。

### Tool 的正式定义

在企业数字员工 Agent OS 中，`Tool` 不应被视为单一技术对象，而应定义为一个三层结构：

- `ToolDefinition`
- `ToolCapability`
- `ToolInvocation`

这三层分别对应：

- 平台能力定义
- 数字员工岗位授权
- 某次运行中的实际调用记录

### `ToolDefinition`

`ToolDefinition` 是平台级工具定义，用来回答：

- 这是什么工具
- 它的能力边界是什么
- 风险等级是什么
- 输入输出长什么样
- 是否只读
- 是否产生副作用

它更像平台能力目录或工具注册表。

首版建议至少包含：

- `toolKey`
- `name`
- `category`
- `purpose`
- `riskLevel`
- `inputSchema`
- `outputSchema`
- `sideEffectLevel`
- `supportsDraftMode`

### `ToolCapability`

`ToolCapability` 是某个数字员工被授予的工具能力，用来回答：

- 这个数字员工是否可以用这个工具
- 可以用到什么程度
- 是否有限制
- 是否只能草稿化

这使得同一个工具在不同数字员工身上可以拥有不同使用模式。

首版建议至少包含：

- `toolKey`
- `enabled`
- `mode`
  - `read`
  - `write`
  - `draft_then_execute`
- `scope`
- `constraints`
- `visibleToKernel`

### `ToolInvocation`

`ToolInvocation` 是某次 `Run` 中对工具的一次实际调用记录，用来回答：

- 这次有没有调用工具
- 调了哪个工具
- 用了什么参数
- 成功还是失败
- 结果是什么
- 是否产生了副作用

首版建议至少包含：

- `runId`
- `toolKey`
- `phase`
- `inputPayload`
- `outputPayload`
- `status`
- `errorMessage`
- `startedAt`
- `finishedAt`

### 工具执行返回协议

首版建议所有工具执行都返回统一的系统结果对象，而不是直接返回自由文本。

工具的职责是先给 Runtime 一个结构化结果，再由 Runtime 决定：

- `Run` 状态
- `truth state`
- 最终对用户的表达

建议统一协议：

```ts
type ToolExecutionResult = {
  status: "success" | "partial_success" | "failed" | "blocked";
  effectType:
    | "read_only"
    | "draft_created"
    | "state_changed"
    | "external_delivered"
    | "no_effect";
  output: Record<string, unknown> | null;
  sideEffect: {
    resourceType: string;
    resourceId?: string;
    summary: string;
  } | null;
  error: {
    code: string;
    message: string;
    retryable: boolean;
  } | null;
  truthStateHint:
    | "已理解"
    | "已生成草稿"
    | "已创建"
    | "已执行"
    | "未完成"
    | null;
};
```

#### 字段作用

- `status`
  - 工具执行层面的结果状态
- `effectType`
  - 这次调用属于只读、草稿创建、状态变更、外部送达还是无效果
- `output`
  - 工具的结构化输出
- `sideEffect`
  - 副作用对象与简要说明
- `error`
  - 标准化错误信息
- `truthStateHint`
  - 工具执行层建议的表达方向，但不直接决定最终 truth state

#### 设计原则

- Tool 不直接给用户生成最终回复
- Tool 先返回结构化结果
- Runtime 再决定：
  - `Run` 状态如何推进
  - 最终 `truth state`
  - 用户看到的最终表达

### Tool 与其他核心对象的关系

#### 与 `Persona`

- `Persona` 定义岗位
- `ToolCapability` 定义该岗位被授予的行动手段

#### 与 `Task`

- `Task` 可声明 `toolRequirements`
- Runtime 执行任务时必须检查对应的 `ToolCapability`

#### 与 `Run`

- `Run` 表示一次运行
- `ToolInvocation` 是 `Run` 内部的重要子记录

#### 与 `Kernel`

Kernel 不直接消费底层 `ToolDefinition` 的全部技术细节。  
Kernel 主要消费的是当前数字员工可见的 `ToolCapability` 摘要，也就是 prompt 中的工具能力说明。

### 工具分层

#### Level 1：查询型工具

特点：

- 只读
- 低风险
- 适合主动调用

例如：

- 查询日报
- 查询组织成员
- 查询历史报告
- 查询历史任务
- 查询相关记忆

#### Level 2：内部结构化动作工具

特点：

- 修改系统内部状态
- 风险中等
- 必须经过权限与协议约束

例如：

- 创建长期任务草稿
- 修改设定草稿
- 写结构化记录

#### Level 3：外部副作用工具

特点：

- 影响外部世界
- 风险最高
- 必须最保守

例如：

- 发邮件
- 发钉钉消息
- 调第三方写操作

### 工具库与工具子集

首版建议采用两层工具体系：

1. 组织级共享工具库
2. 每个数字员工自己的工具子集

一个数字员工“会什么”，不仅由 Persona 决定，也由它启用的工具集合决定。

### 工具分类建议

首版建议 `ToolDefinition.category` 至少区分为：

1. `knowledge_query`
   - 查询日报、报告、成员、任务、记忆
2. `system_action`
   - 修改设定、创建任务、修改任务、写结构化记忆
3. `delivery_action`
   - 发邮件、发钉钉、发站内通知
4. `integration_action`
   - 调第三方系统写操作

### 查询型与动作型的调用区别

- 查询型工具：可隐式调用
- 动作型工具：必须先草稿化，再由系统执行

### 高风险工具默认链路

对于：

- 发邮件
- 创建长期任务
- 修改长期任务
- 修改数字员工设定
- 写入长期记忆

默认链路应为：

1. 模型输出结构化草稿
2. 系统做权限与参数校验
3. 系统执行真实动作
4. 系统返回真实结果

## 记忆体系

记忆不是聊天仓库，而是未来会影响判断与行为的长期认知层。

### 首版写入原则

- 以事实为底
- 谨慎沉淀判断
- 所有长期记忆都必须可解释、可纠正、可过期

### 应优先写入的内容

1. 结构化状态引用
   - 设定
   - 长期任务
   - 工具配置
   - 执行结果
   - 报告产物
2. 可验证的观察事实
3. 带边界的组织观察结论
4. 稳定的用户偏好

### 不应写入的内容

- 一次性闲聊
- 无依据的印象判断
- 强烈主观评价
- 对动机的猜测
- 未确认成功的动作结果
- 高敏感但无长期价值的信息

### 长期记忆元信息要求

每条长期记忆至少建议带：

- `memoryType`
- `summary`
- `source`
- `scope`
- `timeRange`
- `evidence`
- `confidence`
- `createdAt`
- `expiresAt` 或 `reviewAt`

## 生产级最小可上线形态

如果按生产级方向定义第一版，我建议它至少具备以下形态：

### 产品入口

主入口是数字员工目录。

用户先看到：

- 数字员工列表
- 每个数字员工的身份 / 职责摘要
- 自己是否是管理员
- 最近活跃状态

点击默认进入对话。

### 核心交互

首版只需要两类交互：

#### 成员使用

- 提问
- 请求分析
- 请求即时帮助

#### 管理员塑造

- 改身份
- 改职责
- 改表达风格
- 创建长期任务
- 修改长期任务

### 最小治理面板

虽然对话是主入口，但首版仍应提供最小治理面板：

- 数字员工详情
- 任务列表
- 运行记录

这些页面用于治理，不应取代数字员工目录和对话作为主入口。

### 首版上线标准

建议将“可上线”定义为：

- 企业能创建多个数字员工
- 每个数字员工有清晰 Persona
- 管理员能通过对话修改 Persona
- 管理员能通过对话创建长期任务
- 成员能与数字员工对话
- 所有高风险动作有权限控制
- 所有动作型结果有真相状态标签
- 所有关键动作有 run / audit 记录

## 技术选型决策

为避免实现阶段不断反复推翻底座，vNext 首版建议提前锁定以下技术选型。

### 1. Kernel 调用方式

首版建议继续使用 Vercel AI SDK 作为底层模型调用能力，但在内部包一层独立的 LLM adapter。

建议分成三层：

1. `Kernel API`
   - Runtime 直接调用的内核接口
2. `LLM Adapter`
   - 统一封装结构化输出、模型参数、错误处理
3. `Vercel AI SDK`
   - 实际底层调用实现

这样做的目标是：

- 不推翻当前技术栈
- 避免 Runtime 与 SDK 强耦合
- 便于后续按 Kernel phase 切换不同模型

### 2. 协议与校验层

首版建议协议层全面使用 Zod。

Zod 应用于：

- Kernel 协议
- Runtime 边界对象
- API 输入输出
- JSON 持久化字段

原则是：

- `schema first`
- TypeScript 类型通过 `z.infer` 从 schema 推导

原因是：

- Kernel 与 Runtime 的很多输入输出都来自模型、API、JSON 字段
- 这些地方需要运行时校验，而不仅是静态类型

### 3. Runtime 执行模型

首版建议：

- 交互类动作以同步请求内执行为主
- 但 Task / Run / Executor 的边界按未来异步 job 体系设计

这意味着：

- 当前不急于引入完整 queue / worker / retry infra
- 但 Runtime 的执行入口必须与触发入口解耦

设计原则：

- 先把运行模型做对
- 再把执行方式做重

### 4. 记忆存储模型

首版建议：

- 采用 MySQL 结构化存储
- 不引入向量检索
- 预留 `memory store / memory retriever` 抽象

当前优先目标不是“语义召回最强”，而是：

- 记忆对象模型正确
- 写入门槛正确
- 记忆可治理
- 记忆可纠错 / 过期 / 撤销

原则是：

- 先做“正确记忆”
- 以后再做“聪明检索”

### 5. 任务调度模型

首版建议采用数据库驱动的调度模型：

- 任务定义存在数据库
- 调度信息存在数据库
- `nextRunAt` / `lastRunAt` / `lastRunStatus` 等调度字段进入 Task
- 使用简单 cron / 扫描入口挑出应执行的任务
- Runtime 负责真正执行

设计原则是：

- 调度器只负责发现“该跑的任务”
- Runtime 才负责真正业务执行

也就是说：

- 先让任务可调度
- 再让调度变复杂

## 首版技术决策总结

企业数字员工 Agent OS vNext 首版建议采用以下技术路线：

1. Kernel：Vercel AI SDK + 内部 LLM adapter
2. 协议层：Zod 主导
3. Runtime：同步优先，异步可演进
4. 记忆：MySQL 结构化优先
5. 调度：DB-backed scheduler

这些技术决策的共同目标不是追求“最重的能力栈”，而是：

- 保证 vNext 第一阶段能稳定落地
- 同时不给未来的 Runtime Engine 演进埋结构性障碍

## 结论

生产级企业数字员工 Agent OS vNext 不应围绕某个具体业务场景构建，也不应以聊天页或模板功能作为系统中心。

它应当是：

- 对用户来说，以数字员工为中心的组织级智能产品
- 对系统来说，以 Runtime Engine 为中心的持续运行智能体平台

而日报审核、洞察生成、报告发送、任务观察等，都只是数字员工可能承担的具体工作，而不是架构中心。
