# 企业数字员工 Agent OS vNext Kernel / Runtime 契约清单

## 目的

这份文档用于在 `Digital Employee Agent OS vNext Foundation` 编码前，锁定 `Agent OS Kernel` 与 `Digital Employee Runtime` 之间的最小契约。

这份清单要解决的核心问题是：

1. Kernel 暴露哪些接口  
2. 每个接口接收什么输入  
3. 每个接口输出什么结构  
4. Runtime 如何消费这些结构  

这份文档的目标不是定义所有未来能力，而是先保证第一阶段实现不会因为接口边界不清而漂移。

---

## 总原则

`Kernel` 与 `Runtime` 的职责分工必须保持明确：

- `Kernel`
  - 负责认知规则、结构化判断、动作草稿建议、真相表达建议、记忆写入建议
- `Runtime`
  - 负责上下文加载、权限校验、真实执行、状态推进、审计记录、最终结果组装

一句话概括：

- `Kernel` 决定“怎么理解”
- `Runtime` 决定“能不能做、真的做了什么”

---

## 第一阶段建议锁定的 4 个 Kernel 接口

### 1. `decideIntent()`

职责：

- 承担 Kernel Phase 1
- 对当前消息做一级意图判断
- 判断是否需要管理员权限
- 判断是否需要追问
- 判断是否需要工具与记忆

这一阶段**不负责**：

- 生成具体 Task 草稿
- 生成 Persona patch
- 返回最终用户回复

输出对象：

- `IntentDecision`

---

### 2. `draftIdentityUpdate()`

职责：

- 在 `intentType = identity_update` 时
- 根据当前上下文与消息生成 Persona 修改草稿

这一阶段**不负责**：

- 直接更新 Persona
- 直接决定是否真的生效

输出对象：

- `IdentityUpdateDraft`

---

### 3. `draftTaskDelegation()`

职责：

- 在 `intentType = task_create_or_update` 时
- 根据当前上下文与消息生成长期任务草稿

这一阶段**不负责**：

- 直接创建任务
- 直接修改任务状态
- 直接触发执行

输出对象：

- `TaskDelegationDraft`

---

### 4. `postActionReason()`

职责：

- 在 Runtime 执行动作之后
- 基于真实执行结果给出：
  - 真相表达建议
  - 记忆写入建议

这一阶段**不负责**：

- 真正写入长期记忆
- 最终拍板 Truth State

输出对象：

- `PostActionReasoningResult`

---

## Kernel 接口统一输入原则

第一阶段建议所有 Kernel 接口都统一吃“纯对象输入”，而不是零散字段。

统一输入对象建议分成以下部分：

- `persona`
- `user`
- `tools`
- `memory`
- `runtime`
- `message`

建议形状如下：

```ts
type KernelInput = {
  persona: PersonaPromptContext;
  user: UserPromptContext;
  tools: ToolPromptContext[];
  memory: MemoryPromptContext;
  runtime: RuntimePromptContext;
  message: {
    content: string;
    triggerType: "conversation" | "task" | "event";
  };
};
```

设计原则：

- `KernelInput` 不依赖 Web 框架对象
- `KernelInput` 可以被 chat / cron / webhook / worker 复用
- `KernelInput` 是 prompt builder 与 protocol layer 的共同基础

---

## 第一阶段建议锁定的 4 个输出对象

### 1. `IntentDecision`

建议至少包含：

- `intentType`
- `confidence`
- `requiresAdmin`
- `requiresClarification`
- `clarificationQuestion`
- `needsTools`
- `needsMemory`
- `riskLevel`

说明：

- 这是 Runtime 路由与权限判断的主要输入
- 第一阶段不建议在这里混入具体业务 patch 或 task 草稿

---

### 2. `IdentityUpdateDraft`

建议至少包含：

- `patch`
- `missingFields`
- `readyToExecute`

补充原则：

- `patch` 应是 `partial patch`
- 第一阶段不建议 whole object overwrite

说明：

- 这份草稿由 Runtime + Executor 决定是否真正落库

---

### 3. `TaskDelegationDraft`

建议至少包含：

- `taskType`
- `goal`
- `schedule`
- `targetAudience`
- `deliveryChannel`
- `contentScope`
- `toolRequirements`
- `missingFields`
- `readyToExecute`

说明：

- 这是长期任务创建/修改的结构化草稿
- 不应在此阶段直接创建 Task

---

### 4. `PostActionReasoningResult`

建议至少包含：

- `truthStateRecommendation`
- `memoryWriteRecommendation`

说明：

- 用于 Runtime 在真实执行后生成可信响应
- 仍然由 Runtime 对最终 truth state 负责

---

## Runtime 的消费顺序

第一阶段建议 Runtime 的主链路固定为：

1. `decideIntent(kernelInput)`
2. `policyGuard(intentDecision, executionContext)`
3. 按意图分流：
   - `identity_update` -> `draftIdentityUpdate()`
   - `task_create_or_update` -> `draftTaskDelegation()`
   - 其它意图进入分析 / 即时动作分支
4. `executor(...)`
5. `postActionReason(...)`
6. `truthRenderer(...)`

这个顺序的目的，是明确把以下几个阶段分开：

- 认知判断
- 权限校验
- 草稿生成
- 真实执行
- 表达与记忆建议

---

## Runtime 侧应承担的责任

为避免边界混乱，Runtime 必须明确承担这些责任：

- 加载 ExecutionContext
- 做权限硬校验
- 调用正确的 Kernel phase
- 执行数据库或工具动作
- 推进 Run 状态
- 记录 Audit
- 最终生成 RuntimeResult

Runtime 不应：

- 自行猜测意图
- 自行构造高阶业务 draft
- 绕过 Kernel 直接给出“语义判断”

---

## Kernel 侧不应越界的事项

为避免 Kernel 膨胀，明确约束：

- `Kernel` 不直接更新数据库
- `Kernel` 不直接执行工具
- `Kernel` 不直接修改 Persona
- `Kernel` 不直接创建 Task
- `Kernel` 不直接决定最终用户 truth state
- `Kernel` 不直接输出最终产品层 response

Kernel 的输出应始终保持为：

- 结构化判断
- 结构化草稿
- 结构化建议

---

## Product / BFF 不应承担的责任

同样需要明确：

- Product Layer
  - 不应理解 Kernel 细节
  - 不应自行判断 intent
  - 不应自行拼装业务 draft
- BFF / route
  - 只负责：
    - session -> user context
    - request body -> runtime request
    - runtime result -> API response

---

## 推荐的最小边界对象

为了让系统边界稳定，第一阶段建议至少单独定义这几个运行时对象：

- `KernelInput`
- `IntentDecision`
- `IdentityUpdateDraft`
- `TaskDelegationDraft`
- `PostActionReasoningResult`
- `ExecutionContext`
- `RuntimeRequest`
- `RuntimeResult`

其中：

- `KernelInput`
  - Kernel phase 的标准输入
- `ExecutionContext`
  - Runtime 已完成上下文加载后的内部对象
- `RuntimeRequest`
  - 外层入口转入 Runtime 的统一输入
- `RuntimeResult`
  - Runtime 返回 Product/BFF 的统一输出

---

## 一句话结论

第一阶段 `Kernel / Runtime` 契约建议锁成这样：

- `Kernel`
  - `decideIntent()`
  - `draftIdentityUpdate()`
  - `draftTaskDelegation()`
  - `postActionReason()`

- `Runtime`
  - 加载上下文
  - 做权限校验
  - 消费 Kernel 结构化判断
  - 执行真实动作
  - 推进状态与审计
  - 返回最终结果

只要这个契约稳定，后续 `digital-employees` 新域的实现就不容易在 Kernel、Runtime、BFF、Product 之间反复串边界。
