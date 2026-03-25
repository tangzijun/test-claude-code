# 企业数字员工 Agent OS vNext 编码前检查清单

## 目的

这份文档用于在正式执行 `Digital Employee Agent OS vNext Foundation` 之前，收敛那些**不会改变总方向、但如果不先锁定就会在实现中反复摇摆**的关键点。

它不替代：

- vNext 总纲设计
- vNext foundation plan
- roadmap

它只回答一个问题：

> 在真正开始编码前，哪些内容还需要进一步确认，才能让第一阶段实现保持稳定、克制、可验证。

---

## 使用方式

这份清单按 3 个优先级层次组织：

- `P0`
  - 不先明确就会直接阻塞 foundation 开工
- `P1`
  - 不会阻塞第一行代码，但会在实现中很快反复返工
- `P2`
  - 可以在实现过程中渐进收敛，不必先全部定稿

每项都尽量用“待决定事项 + 建议方向”的形式记录，便于后续继续迭代。

---

## P0：开工前必须再锁一次

### 1. v1 最小数据模型清单

虽然 `DigitalEmployee / Persona / Task / Run / Memory / Tool` 六个核心对象已经确定，但编码前仍需要明确：

- 第一阶段数据库里到底要落哪些表
- 哪些对象先以 JSON 字段承载
- 哪些字段必须一开始就结构化
- 哪些对象只需要“最小可运行骨架”

建议至少先拉出一张最小清单，明确：

- `digital_employees`
- `digital_employee_personas`
- `digital_employee_tasks`
- `digital_employee_runs`
- `digital_employee_run_audits`
- `digital_employee_tool_capabilities`

并明确第一阶段**暂不落地**或仅以最小形式落地的对象：

- 完整 memory store
- tool invocation 细粒度扩展表
- 复杂 task versioning
- 高级 delivery log

关键目标不是“先建全”，而是：

- 先让 Runtime / Task / Run / Persona 能稳定闭环

---

### 2. Kernel / Runtime 契约清单

总纲里已经确定：

- `Kernel` 输出结构化判断
- `Runtime` 负责真实执行闭环

但编码前需要再单独列出最小接口清单，否则实现中接口容易漂移。

建议正式锁定第一阶段这几个接口：

- `decideIntent(input): IntentDecision`
- `draftIdentityUpdate(input): IdentityUpdateDraft`
- `draftTaskDelegation(input): TaskDelegationDraft`
- `postActionReason(input): TruthStateRecommendation + MemoryWriteRecommendation`

同时还需要明确：

- 每个 phase 的输入对象长什么样
- 哪些字段由 Runtime 提供
- 哪些字段必须经过 Zod 校验
- phase 失败时返回结构化错误还是抛异常

建议原则：

- `Kernel` 接口只接纯对象
- `Kernel` 不接 Web 框架对象
- `Kernel` 输出永远是结构化协议对象，不直接输出最终用户回复

---

### 3. Runtime Request / Response 契约

编码前还需要明确 Runtime 在系统中的标准边界对象。

至少需要锁定：

- `RuntimeRequest`
  - 来源于 chat / cron / webhook / manual trigger 的统一输入
- `ExecutionContext`
  - Runtime 内部加载后的上下文对象
- `RuntimeResult`
  - Product / BFF 最终可消费的结果对象

尤其需要决定这些字段放在哪一层：

- truth state
- draft summary
- created resource id
- run summary
- user-facing explanation

建议原则：

- route 只负责把 HTTP 输入转成 `RuntimeRequest`
- Runtime 返回 `RuntimeResult`
- Product 层不需要理解 Kernel 协议细节

---

### 4. Persona Patch 规则

已经确定了 Persona 的主要结构，但还没完全锁定管理员通过对话修改 Persona 时，最终 patch 应如何表达。

这里是第一阶段很容易失控的点之一。

需要明确：

- `IdentityUpdateDraft` 是 whole object overwrite 还是 partial patch
- 一句话修改多个字段时，是否允许一次性 patch
- 哪些字段可以直接 patch
- 哪些字段修改需要额外 guard

建议方向：

- 第一阶段统一采用 `partial patch`
- 允许一次修改多个字段
- 但 patch 对象只能覆盖白名单字段：
  - `identity`
  - `responsibilities`
  - `focusAreas`
  - `communicationStyle`
  - `adminRules`

这样既保留自然语言灵活性，又不会让 Persona 更新逻辑发散。

---

### 5. Task 冲突与去重规则

Task 已经被定义为长期委派对象，但第一阶段还没明确：

- 相同长期任务重复创建时怎么处理
- 是允许并存
- 还是自动去重
- 还是提示存在相似任务

不先定，后面很容易出现：

- 同一个数字员工被创建多个几乎相同的定时任务
- 产品层难以解释“为什么每天发两次”

建议方向：

- 第一阶段先不做复杂自动合并
- 但要做“相似任务冲突检测”
- 如果检测到：
  - 同类 taskType
  - 相同 schedule
  - 相同 audience / channel / scope
  - 同一数字员工
- 则默认返回：
  - 建议更新已有任务
  - 或提示管理员确认创建新任务

---

## P1：实现初期很快会碰到，建议尽早补清

### 6. Audit 最小必记字段

我们已经确认系统必须可追溯，但编码前最好再明确第一阶段 audit 的最小字段集合。

建议最少记录：

- `runId`
- `employeeId`
- `triggerType`
- `triggeredBy`
- `intentType`
- `draftType`
- `executedAction`
- `truthState`
- `status`
- `errorCode`
- `createdAt`

同时建议把以下内容作为第二层扩展：

- tool invocations
- memory write recommendations
- state transition history

---

### 7. 失败分类与 blocked 规则

目前已经有：

- `failed`
- `blocked`

但还需要进一步明确：

- 什么错误只影响单次 Run
- 什么错误会把 Task 置为 `blocked`
- 什么错误可重试
- 什么错误应直接提示权限问题

建议先分 4 类：

- `permission_error`
- `validation_error`
- `execution_error`
- `dependency_error`

并约定：

- `validation_error`
  - 倾向 `awaiting_clarification` 或 `draft_ready`
- `permission_error`
  - 直接拒绝，不生成可执行动作
- `dependency_error`
  - 可把 Task 置为 `blocked`
- `execution_error`
  - 先只影响单次 Run

---

### 8. ToolActionDraft 的首版边界

虽然 Tool 三层模型和 `ToolExecutionResult` 已经定了，但 `ToolActionDraft` 本身还没最终收敛。

第一阶段最好先锁定：

- 哪些动作一定用更高阶 draft 表达：
  - `IdentityUpdateDraft`
  - `TaskDelegationDraft`
- 哪些动作才走通用 `ToolActionDraft`

建议方向：

- 第一阶段不要过早泛化
- `ToolActionDraft` 只承接：
  - 外部 delivery action
  - integration action
- system_action 优先走高阶业务 draft

---

### 9. MemoryWriteRecommendation 的首版粒度

写入策略原则已经比较清楚，但第一阶段真正要不要实现“可执行的 memory recommendation”，还需要再收一下范围。

建议先限制为：

- 只输出 recommendation
- Runtime 可选择忽略
- 第一阶段不强制真实写入复杂长期记忆

也就是先让 `MemoryWriteRecommendation` 成为协议的一部分，而不是立刻成为完整 memory system 的实现入口。

---

### 10. 新旧域并存策略

虽然 clean-slate 原则已经明确，但编码时仍需进一步规定：

- 新功能是否完全进入 `digital-employees` 新域
- 是否严禁新 Runtime 依赖旧 `agents` 域代码
- 旧页面和新页面如何并存

建议方向：

- 第一阶段所有新增核心逻辑只进入 `src/lib/digital-employees/`
- 旧 `agents` 域不承担任何 vNext Runtime 职责
- 产品入口可以并存，但 runtime 不可混用

---

## P2：可在实现过程中渐进收敛

### 11. Truth State 的 UI 呈现方式

架构上已经有：

- `已理解`
- `已生成草稿`
- `已创建`
- `已执行`
- `未完成`

但第一阶段未必需要立刻把它们全部做成统一 UI 组件。

建议：

- 先在 RuntimeResult 中稳定输出 truth state
- UI 层先以简单 badge / label 呈现
- 视觉体系后面再统一

---

### 12. Prompt Sections 的物理拆分粒度

已经有 prompt sections 设计，但第一阶段未必要一开始就拆成很多小文件。

可选路径：

- 先一个 `core.md`，内部按 section 分段
- 后续再拆成多个独立 section 文件

关键点是 builder 契约先对，而不是文件数先对。

---

### 13. Task Versioning 策略

任务生命周期和 task/run 关系已经比较清楚，但“修改任务是否要版本化”仍可延后。

建议第一阶段：

- 先做简单覆盖更新
- 保证 audit 可追溯
- 真正的任务版本化放到后续阶段

---

### 14. Run 错误模型的进一步细分

首版不必一开始就设计非常细的错误 taxonomy。

建议第一阶段：

- 锁最关键的几类错误
- 把 executor / truth-renderer / audit 串起来
- 细颗粒度后续再补

---

## 建议的开工前最终检查顺序

在开始实现前，建议按这个顺序补齐：

1. 锁定 v1 最小数据模型清单
2. 锁定 Kernel phase API
3. 锁定 Runtime request / response 契约
4. 锁定 Persona patch 规则
5. 锁定 Task 冲突与去重规则

到这一步，`vNext foundation` 就已经具备稳定开工条件。

---

## 一句话结论

当前 `Agent OS vNext` 的大方向已经足够稳定。  
真正还缺的，不是新的顶层设计，而是这几个**会直接影响编码边界的落地细节**：

- 数据模型最小集
- Kernel / Runtime 契约
- Persona patch 规则
- Task 冲突策略
- Audit / 错误模型的最小闭环

把这些补齐后，foundation 代码实现就可以真正开始，而且不会一边写一边重新设计核心边界。
