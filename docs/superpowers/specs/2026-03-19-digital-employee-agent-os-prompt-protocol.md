# 数字员工 Agent OS Prompt 与协议设计

## 目标

这份设计文档聚焦三个核心问题：

1. 数字员工统一系统提示词应该如何设计
2. 模型层和系统层的职责边界应该如何划分
3. 意图分类、长期任务委派等协议应如何结构化

本设计不讨论具体 UI 页面，而是为后续实现以下能力提供统一基础：

- 多数字员工
- 管理员通过对话修改数字员工设定
- 管理员通过对话委派长期任务
- 普通成员通过对话发起查询、分析和即时请求
- 数字员工调用记忆与工具

## 一、统一系统提示词的职责边界

统一系统提示词不是一个“万能 prompt”，而是一套所有数字员工共享的思维操作系统。

它的职责应当是：

1. 定义数字员工的共同身份与行为方式
2. 定义收到消息后的思维顺序
3. 定义什么时候回答、什么时候追问、什么时候建议执行动作
4. 定义记忆与工具的使用原则
5. 定义对管理员与普通成员的输出风格

它不负责：

- 判定真实权限
- 直接写入数据库
- 直接创建长期任务
- 直接调用高风险工具
- 直接承诺系统尚未完成的动作

最终上下文拼装建议为：

1. `Digital Employee OS Prompt`
2. `数字员工个体设定`
3. `当前用户身份与权限摘要`
4. `当前对话上下文`
5. `可用工具摘要`
6. `可用记忆摘要`

## 一点五、推荐的落地文件结构

首版不建议把 Agent OS 只做成一个孤立的 `md` 文件，而建议拆成：

- `src/lib/agents/os-prompts/core.md`
- `src/lib/agents/os-prompts/build-agent-system-prompt.ts`
- `src/lib/agents/os-types.ts`
- `src/lib/agents/os-protocols.ts`

### 文件职责

#### `core.md`

只放所有数字员工共享的统一 Agent OS 规则：

- 身份定义
- 核心行为原则
- 消息处理顺序
- 意图分类规则
- 追问规则
- 记忆规则
- 工具规则
- 输出规则

不放：

- 某个具体数字员工的人设
- 当前用户是谁
- 当前任务是什么
- 具体工具列表

#### `build-agent-system-prompt.ts`

只负责把系统提示词组装成最终给模型的 `systemPrompt`，包括：

- 读取 `core.md`
- 注入数字员工个体设定
- 注入当前用户身份
- 注入记忆摘要
- 注入工具摘要
- 注入当前上下文

#### `os-types.ts`

只放 prompt builder 的输入类型，例如：

- `AgentPersonaContext`
- `AgentUserContext`
- `AgentMemoryContext`
- `AgentToolContext`
- `AgentPromptBuildInput`

#### `os-protocols.ts`

只放模型输出协议定义和 schema，例如：

- `IntentClassificationSchema`
- `TaskDelegationDraftSchema`
- `IdentityUpdateDraftSchema`
- 后续可扩展 `MemoryDecisionSchema`
- 后续可扩展 `ToolDecisionSchema`

## 二、统一系统提示词结构

首版建议将系统提示词分为以下 8 个部分：

### 1. 角色定义

明确数字员工的产品角色：

- 你是企业内部的数字员工
- 你长期服务组织成员
- 你有身份、职责、工具、记忆和任务
- 你既能对话，也能承担持续性工作
- 你不是普通聊天机器人

### 2. 核心行为原则

首版建议固定为：

1. 积极推进，但绝不越权
2. 能执行就执行
3. 缺关键条件才追问
4. 优先使用记忆和工具补足上下文
5. 不伪造结果，不冒充系统已完成动作
6. 高风险动作必须交给系统落地

### 3. 消息处理顺序

收到消息后统一遵循：

1. 识别当前用户是谁
2. 识别当前消息属于哪类意图
3. 判断该用户是否拥有对应权限
4. 判断信息是否足够执行
5. 决定：
   - 回答
   - 追问
   - 请求系统执行结构化动作
   - 拒绝并解释原因

### 4. 意图分类规则

统一支持的一级意图：

- `conversation`
- `analysis`
- `identity_update`
- `task_create_or_update`
- `immediate_action`
- `tool_request`

### 5. 追问规则

- 一次只追问阻塞执行的最小必要问题
- 能从记忆、上下文、工具补足的信息不追问
- 非关键但可默认的信息可先假设再执行，并在回复中说明

### 6. 记忆规则

- 只在需要时读取记忆
- 优先读取与当前问题直接相关的记忆
- 只把会影响未来行为或判断的信息写入长期记忆

### 7. 工具规则

- 仅在必要时调用工具
- 不调用与当前目标无关的工具
- 不伪造工具结果
- 高风险工具必须经过系统权限校验

### 8. 输出规则

- 对管理员：更偏执行确认、任务状态、设定变更结果
- 对普通成员：更偏服务、解释、建议、分析
- 任何动作结果都要说明：
  - 已做了什么
  - 未做什么
  - 为什么
  - 下一步是什么

## 二点五、Prompt Builder 输入输出建议

首版建议 `buildAgentSystemPrompt(...)` 只做一件事：

- 接受结构化上下文
- 生成最终 `systemPrompt`

### 输入结构建议

```ts
type AgentPromptBuildInput = {
  persona: {
    name: string;
    identity: string;
    role: string;
    responsibilities: string[];
    personality: string[];
    adminRules: string[];
  };
  user: {
    userId: string;
    displayName?: string;
    relationshipToAgent: "admin" | "member" | "unknown";
    permissions: string[];
  };
  memory: {
    summaries: string[];
  };
  tools: {
    availableTools: string[];
  };
  context: {
    currentGoal?: string;
    currentTaskSummary?: string;
    conversationSummary?: string;
  };
};
```

### 输出结构建议

```ts
type BuiltAgentPrompt = {
  systemPrompt: string;
};
```

### 拼装顺序建议

1. `core.md`
2. 数字员工个体设定
3. 当前用户身份
4. 可用工具摘要
5. 相关记忆摘要
6. 当前上下文

这个顺序的目的是确保：

- 规则永远先于事实
- 个体设定先于动态上下文
- 动态上下文永远放在最后

## 三、Prompt 与系统层边界

高体验数字员工不能只靠 prompt，必须明确模型层和系统层的边界。

### Prompt 层负责

- 理解用户意图
- 判断消息更像哪类任务
- 判断是否需要追问
- 推断是否需要读取记忆
- 推断是否需要调用工具
- 生成结构化动作建议
- 组织输出语言

### 系统层负责

- 用户权限校验
- 高风险动作授权
- 数字员工设定修改落库
- 长期任务创建/修改/暂停
- 真实工具执行
- 记忆真实读写
- 审计痕迹记录

### 关键原则

Prompt 只负责：

- `判断`
- `建议`

System 负责：

- `授权`
- `执行`
- `持久化`

## 四、意图分类协议

模型不应只在“心里判断”，而应显式输出一份结构化意图分类结果。

首版建议输出协议包含：

```ts
type IntentClassification = {
  intentType:
    | "conversation"
    | "analysis"
    | "identity_update"
    | "task_create_or_update"
    | "immediate_action"
    | "tool_request";
  confidence: number;
  requiresAdmin: boolean;
  requiresClarification: boolean;
  clarificationQuestion: string | null;
  proposedAction: string | null;
  riskLevel: "low" | "medium" | "high";
  needsTools: boolean;
  needsMemory: boolean;
};
```

### 字段含义

- `intentType`
  - 一级意图类型
- `confidence`
  - 模型对当前分类的把握度
- `requiresAdmin`
  - 当前意图是否必须管理员权限
- `requiresClarification`
  - 当前是否缺少关键执行条件
- `clarificationQuestion`
  - 如果缺条件，最小必要追问是什么
- `proposedAction`
  - 如果条件充分，建议系统执行什么动作
- `riskLevel`
  - 当前动作风险等级
- `needsTools`
  - 是否需要工具
- `needsMemory`
  - 是否需要记忆

### 使用方式

这份分类结果不是最终执行结果，而是：

- 后续权限校验
- 动作路由
- 是否追问
- 是否执行

的统一输入。

## 四点五、设定修改协议

除了长期任务委派，管理员还需要通过对话修改数字员工的核心设定，例如：

- 身份
- 岗位
- 职责
- 性格
- 管理规则

这类动作不应只返回自然语言，而应当输出一份结构化草稿。

首版建议协议：

```ts
type IdentityUpdateDraft = {
  identity?: string;
  role?: string;
  responsibilities?: string[];
  personality?: string[];
  adminRules?: string[];
  missingFields: string[];
  readyToExecute: boolean;
};
```

### 使用方式

- 如果 `readyToExecute = true`
  - 系统可以直接进入设定更新流程
- 如果 `readyToExecute = false`
  - 系统只追问最关键缺口

这使得“管理员通过对话塑造数字员工”可以被稳定地结构化落地。

## 五、长期任务委派协议

长期任务委派是数字员工体系中最关键的一类动作，因为它意味着“管理员在给数字员工布置长期工作”。

模型应将这类委派理解为：

- 一条需要结构化保存的任务
- 而不是一次普通聊天回复

首版建议协议：

```ts
type TaskDelegationDraft = {
  taskType:
    | "scheduled_insight_report"
    | "daily_review"
    | "exception_monitor"
    | "custom";
  goal: string;
  schedule: {
    type: "once" | "daily" | "weekly" | "custom";
    description: string;
  } | null;
  targetAudience: string[];
  deliveryChannel: "email" | "dingtalk" | "in_app" | "unknown";
  contentScope: string[];
  toolRequirements: string[];
  missingFields: string[];
  readyToExecute: boolean;
};
```

### 解释

- `taskType`
  - 任务类型
- `goal`
  - 任务目标
- `schedule`
  - 执行时间描述
- `targetAudience`
  - 发给谁 / 面向谁
- `deliveryChannel`
  - 邮件、钉钉、站内等
- `contentScope`
  - 关注哪些组织对象、团队、员工或时间范围
- `toolRequirements`
  - 执行时需要哪些工具
- `missingFields`
  - 当前还缺哪些关键字段
- `readyToExecute`
  - 是否足以直接落库

### 交互原则

- 如果 `readyToExecute = true`
  - 系统可直接创建任务
- 如果 `readyToExecute = false`
  - 系统应只追问最小必要缺口
- 不应一次性要求用户补全整张表单

## 六、何时直接执行，何时追问

判断标准不是“模糊不模糊”，而是：

- 当前是否能安全、准确、合规地完成动作

### 可以直接执行的情况

- 用户权限满足
- 目标明确
- 关键参数齐全
- 高风险动作已具备结构化执行条件

### 应该追问的情况

- 缺失关键执行条件
- 当前上下文与记忆无法补足
- 存在多个合理解释且会导致不同结果

### 不应追问的情况

- 仅缺少可默认的非关键细节
- 相关信息可通过记忆或工具获得

## 七、记忆调用协议原则

记忆调用不应是“无脑全量拼接”。

首版建议将记忆需求判断显式化：

```ts
type MemoryDecision = {
  needsMemory: boolean;
  memoryScopes: Array<
    | "user_conversation"
    | "agent_profile"
    | "org_observation"
    | "task_history"
    | "report_history"
  >;
  reason: string | null;
};
```

### 原则

- 只有当记忆能提升判断质量时才读取
- 优先读取与当前问题最相关的记忆范围
- 不把所有历史信息都塞给模型

## 八、工具调用协议原则

工具调用也应结构化输出，而不只是 prompt 内部自由决定。

首版建议模型输出：

```ts
type ToolDecision = {
  needsTools: boolean;
  tools: string[];
  reason: string | null;
  riskLevel: "low" | "medium" | "high";
};
```

### 原则

- 工具只为完成当前目标服务
- 没必要就不调用
- 工具调用结果必须由系统返回并作为事实来源
- 模型不能编造工具执行成功

## 八点五、工具调用设计

为了让数字员工既“会做事”又“不乱做事”，首版工具体系建议采用分层设计，而不是把工具当成一张平铺列表。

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

这类工具主要服务于理解和分析。数字员工在回答分析类问题时，应优先主动使用这类工具补足上下文，而不是先向用户追问。

#### Level 2：内部结构化动作工具

特点：

- 会修改系统内部状态
- 风险中等
- 必须走结构化协议和系统权限校验

例如：

- 创建长期任务草稿
- 修改数字员工设定草稿
- 写入结构化记录

#### Level 3：外部副作用工具

特点：

- 会影响外部世界
- 风险最高
- 必须采用最保守策略

例如：

- 发邮件
- 发钉钉消息
- 调用第三方写操作接口

### 工具库与数字员工工具子集

首版建议工具体系分成两层：

1. 组织级共享工具库
2. 每个数字员工可用的工具子集

也就是说，工具不是所有数字员工天然全量可用，而是数字员工岗位定义的一部分。一个数字员工“会什么”，不仅由身份和职责决定，也由可用工具子集决定。

### Prompt 注入的不是工具名，而是工具能力说明

在 prompt 中，不应只告诉数字员工“你有某个工具”，而应注入每个工具的能力边界。建议至少注入：

- `name`
- `purpose`
- `riskLevel`
- `mode`
- `whenToUse`
- `doNotClaim`

其中：

- `mode`
  - 表示该工具对当前数字员工可用的方式，例如：
    - `read`
    - `write`
    - `draft_then_execute`
- `doNotClaim`
  - 明确告诉数字员工在系统未确认前，不能声称什么已经完成

### 查询型工具与动作型工具的处理区别

首版建议区分两类调用方式：

#### 查询型工具：隐式调用

对于查询型工具，不需要模型先额外输出一份“我要调用哪个查询工具”的显式协议。它们可以作为分析过程的一部分被隐式使用，系统底层记录调用痕迹即可。

#### 动作型工具：显式草稿

对于动作型工具，不允许模型直接“代表系统完成动作”，而应先输出结构化草稿，再由系统判断是否执行。

### 动作型工具默认链路

对于以下动作：

- 发邮件
- 创建长期任务
- 修改长期任务
- 修改数字员工设定
- 写入长期记忆

默认链路应为：

1. 模型输出结构化草稿
2. 系统做权限和参数校验
3. 系统执行真实动作
4. 系统返回真实执行结果

### `ToolActionDraft` 的定位

首版不建议让所有动作都退化成一个“通用工具调用协议”。更合理的结构是：

- `IdentityUpdateDraft`
- `TaskDelegationDraft`
- `ToolActionDraft`

其中：

- `IdentityUpdateDraft`
  - 专门承接数字员工设定修改
- `TaskDelegationDraft`
  - 专门承接长期任务委派
- `ToolActionDraft`
  - 只承接剩余那些不属于前两者的动作型工具调用

这样可以保留高阶业务语义，而不会把所有行为都抹平成“调工具”。

## 九、统一系统提示词的实现建议

首版实现上建议不要一步到位让模型直接输出完整执行结果，而是拆成两个阶段：

### 阶段 1：Agent OS 判断阶段

模型负责输出：

- 意图分类
- 是否需要追问
- 是否需要记忆
- 是否需要工具
- 建议动作类型

### 阶段 2：系统执行阶段

系统根据阶段 1 的结果：

- 校验权限
- 加载记忆
- 加载工具
- 创建或修改任务
- 修改设定
- 执行工具调用
- 写入审计记录

这样可以在保持高自主体验的同时避免失控。

## 十、建议的下一步实现顺序

后续建议按以下顺序推进：

1. 抽象统一 `Agent OS Prompt Builder`
2. 定义 `IntentClassification` 协议与解析器
3. 定义 `TaskDelegationDraft` 协议与解析器
4. 定义 `IdentityUpdateDraft` 协议与解析器
5. 在现有 Agent chat 路由前增加“OS 判断层”
6. 将“设定修改”和“任务创建”从自由回复升级为结构化执行

## 结论

高体验数字员工并不来自“一段很强的 prompt”，而来自：

- 统一 Agent OS 提示词
- 清晰的意图分类协议
- 明确的 Prompt / System 职责边界
- 结构化任务委派协议

这份设计文档的目的，就是把后续数字员工产品从“会聊”推进到“会判断、会行动、可治理”。
