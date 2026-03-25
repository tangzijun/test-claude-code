# 企业数字员工 Agent OS vNext Persona Patch 与 Task 冲突规则

## 目的

这份文档用于锁定 `Digital Employee Agent OS vNext Foundation` 第一阶段中，两个最容易在实现中失控的规则面：

- Persona 的对话式 patch 规则
- Task 的冲突检测与去重规则

它们共同服务于一个问题：

> 当管理员用自然语言修改数字员工设定或创建长期任务时，系统如何把自然语言稳定地落成结构化对象，而不在运行时不断漂移。

---

## 一、Persona Patch 规则

### 设计目标

Persona 是数字员工的岗位画像，不是一个随时整包覆盖的人设文本。  
因此首版对话式修改应遵守：

- 小步修改
- 结构化 patch
- 保持可追溯
- 避免对 Runtime 边界造成意外冲击

---

### 规则 1：只允许 `partial patch`

管理员通过对话修改 Persona 时，第一阶段只允许生成 `partial patch`，不允许 whole object overwrite。

也就是说：

- 系统只修改被明确提及的字段
- 未提及字段保持不变

这样做的原因：

- 更适合自然语言逐步塑造
- 更利于审计
- 更不容易出现“模型顺手重写全对象”的风险

---

### 规则 2：允许一次修改多个字段

首版允许一条消息同时修改多个 Persona 字段，例如：

- 修改 `identity`
- 修改 `responsibilities`
- 修改 `focusAreas`

但必须满足：

- 最终仍然落成一个结构化 patch 对象
- 只能覆盖白名单字段

---

### 规则 3：首版 Persona patch 白名单

第一阶段建议允许 patch 的字段只包括：

- `identity`
- `responsibilities`
- `focusAreas`
- `communicationStyle`
- `adminRules`

第一阶段建议**不允许直接通过对话 patch** 的字段：

- `enabledTools`
- `memoryPreferences`

原因：

- `enabledTools` 会直接影响 Runtime 行为边界
- `memoryPreferences` 会影响长期认知治理

这两类能力建议放到下一阶段或单独规则中处理。

---

### 规则 4：多字段修改生成一个 patch 对象

当同一句话同时修改多个字段时：

- 生成一个 `IdentityUpdateDraft`
- 其中 `patch` 内包含多个字段

不建议首版把一条自然语言拆成多个独立 Persona 更新事务。

但审计层必须记录：

- 涉及哪些字段
- 由谁触发
- 最终是否生效

---

### 规则 5：模糊修改优先追问

如果管理员的话不足以明确对应到 Persona 白名单字段，应优先追问，而不是生成模糊 patch。

例如：

- “你以后更像 HR 一点”

这类表达可能同时指向：

- `identity`
- `responsibilities`
- `communicationStyle`

首版不建议在此类情况下“猜着改”。

建议追问：

- 你是希望我调整身份定位、职责重点，还是表达风格？

---

### 规则 6：Persona 修改应生成新版本

虽然第一阶段不做完整 Persona 版本系统，但建议每次 Persona 修改仍然采用：

- 新增一条 Persona 记录
- 切换 `isCurrent = true`

而不是原地覆盖当前 Persona。

这样做的收益：

- 更容易追踪变化
- 为后续版本治理预留路径
- 便于回滚和比对

---

## 二、Task 冲突与去重规则

### 设计目标

Task 是长期工作委派对象。  
如果首版没有基本的冲突检测，数字员工很快就会出现：

- 重复任务
- 相似任务并存
- 管理员自己都不清楚为什么会重复执行

因此第一阶段建议：

- 不做自动合并
- 但必须做相似任务检测

---

### 规则 1：首版不做自动合并

第一阶段不建议让系统自动把两个相似任务合并成一个。

原因：

- 自动合并过于激进
- 很容易误伤管理员真实意图
- 任务合并本身是高语义动作，不适合首版隐式完成

---

### 规则 2：做相似任务检测

第一阶段建议将以下条件作为任务相似度判断的核心基础：

- 同一个 `employeeId`
- 相同 `taskType`
- 相同 `deliveryChannel`
- 相同或高度相似 `targetAudience`
- 相同 `scheduleType`
- 相同或高度相似 `scheduleConfig`
- 当前任务状态属于：
  - `draft`
  - `active`
  - `paused`
  - `blocked`

这些条件组合的目的，是尽量覆盖“看起来像同一长期工作”的任务。

---

### 规则 3：冲突检测是提示，不是硬拒绝

检测到相似任务时，第一阶段不建议直接拒绝创建，而建议由 Runtime 返回以下三类结果之一：

- 建议更新已有任务
- 提示存在相似任务
- 允许明确创建新任务

也就是说，首版更偏：

- 冲突提示
- 人在回路

而不是：

- 强去重
- 系统替用户拍板

---

### 规则 4：任务修改优先走 update 路径

如果管理员的话明显是在修改已有任务，应优先进入 update 路径，而不是 create 路径。

例如：

- “把每天 12 点改成晚上 11 点”
- “以后改成每周一发”
- “不要再发给 HR，只发给老板”

这类表达首版应优先理解为：

- `task_create_or_update`
- 且更偏向 update existing task

---

### 规则 5：无法明确匹配已有任务时才新建

只有在 Runtime 无法稳定匹配到明确的 existing task 时，才应进入 create 路径。

这样做的目标是：

- 降低重复任务概率
- 保持长期任务系统可读
- 让管理员的对话修改更自然

---

### 规则 6：任务冲突检测必须写入审计

Task 冲突检测的结果不应只是运行时临时判断，还应进入 Audit。

建议至少记录：

- 检测到了哪些候选任务
- 当前判断更偏 create 还是 update
- 是否向用户返回了冲突提示
- 最终实际选择了哪条路径

这样后续排查会非常关键。

---

## 三、与 Draft 协议的关系

这两组规则会直接影响两个核心协议：

- `IdentityUpdateDraft`
- `TaskDelegationDraft`

建议理解为：

- Persona patch 规则
  - 决定 `IdentityUpdateDraft.patch` 应如何生成
- Task 冲突规则
  - 决定 `TaskDelegationDraft` 在 Runtime 中如何解释为 create 或 update

也就是说：

- Draft 只是草稿
- 真正的落地行为仍需经过 Runtime 规则解释

---

## 四、首版推荐实现策略

第一阶段建议采用以下实现策略：

### Persona

- `IdentityUpdateDraft`
  - 统一返回 `partial patch`
- Executor
  - 每次更新生成新 Persona 记录
- Audit
  - 记录字段级变化摘要

### Task

- Runtime
  - 在执行 `TaskDelegationDraft` 前先做相似任务查询
- 若命中候选任务
  - 返回“建议更新 / 存在相似任务 / 明确新建”的路径判断
- Executor
  - 只在明确决策后创建或更新 Task

---

## 一句话结论

第一阶段建议把：

- Persona 修改
  - 统一收敛成 `partial patch + new persona version`
- Task 创建/修改
  - 统一收敛成 `相似任务检测 + create/update 路径决策`

这样自然语言到结构化对象的过渡会更稳，也更符合 `Agent OS vNext` 的生产级设计目标。
