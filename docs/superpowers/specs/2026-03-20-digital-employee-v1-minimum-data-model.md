# 企业数字员工 Agent OS vNext 第一阶段最小数据模型清单

## 目的

这份文档用于锁定 `Digital Employee Agent OS vNext Foundation` 第一阶段真正需要落地的数据模型最小集合。

目标不是一次建全所有未来对象，而是只支撑以下闭环：

- 创建数字员工
- 进入对话
- 管理员修改 Persona
- 管理员创建长期 Task
- 产生 Run
- 留下 Audit

这份清单服务于：

- migration 设计
- domain types 设计
- runtime / kernel 契约落地

---

## 设计原则

第一阶段遵守以下原则：

1. 先落地 `DigitalEmployee / Persona / Task / Run / Audit` 最小闭环。  
2. 只把会直接影响 Runtime 闭环的对象先建成表。  
3. 能先通过 JSON 稳定承载的结构，首版不急着过度拆表。  
4. 不为了未来高级能力过早引入复杂模型。  
5. 先保证对象关系和生命周期正确，再逐步增强记忆、工具、投递与版本治理。

---

## 第一阶段建议落地的 6 张主表

### 1. `digital_employees`

这张表承载数字员工本体。

作用：

- 组织归属
- 数字员工名称
- 当前状态
- 创建者

建议字段：

- `id`
- `orgId`
- `name`
- `status`
- `createdBy`
- `createdAt`
- `updatedAt`

字段说明：

- `status`
  - 首版建议支持：
    - `active`
    - `paused`
    - `archived`

说明：

- 不把 Persona 直接塞进这张表
- 这张表只保存数字员工本体最小元信息

---

### 2. `digital_employee_personas`

这张表承载当前生效 Persona 及其未来的轻量版本演进能力。

作用：

- 身份
- 职责
- focus areas
- 表达风格
- 管理规则
- 记忆偏好

建议字段：

- `id`
- `employeeId`
- `version`
- `identity`
- `responsibilities` JSON
- `focusAreas` JSON
- `communicationStyle` JSON
- `adminRules` JSON
- `memoryPreferences` JSON
- `isCurrent`
- `createdBy`
- `createdAt`

字段说明：

- `responsibilities`
  - 建议存数组
- `focusAreas`
  - 建议存数组
- `communicationStyle`
  - 建议存结构化 JSON，而不是自由长文本
- `adminRules`
  - 面向 Kernel 注入与产品治理
- `memoryPreferences`
  - 首版可轻量承载“偏向保留什么”

说明：

- 虽然第一阶段不做完整 Persona 版本管理，但建议先保留 `version`
- 同一 `employeeId` 首版应只允许一个 `isCurrent = true`

---

### 3. `digital_employee_admins`

这张表承载数字员工管理员映射及能力集合。

作用：

- 标识谁能管理某个数字员工
- 为后续 capability-based admin model 提供落点

建议字段：

- `id`
- `employeeId`
- `userId`
- `capabilities` JSON
- `createdBy`
- `createdAt`
- `updatedAt`

字段说明：

- `capabilities`
  - 首版建议先存数组
  - 默认能力集合可包含：
    - `persona_manage`
    - `task_manage`
    - `tool_manage`
    - `memory_manage`
    - `use`

说明：

- 产品层首版仍可呈现为“管理员”
- 底层建议先落 capability 模型，而不是只存布尔管理员标记

---

### 4. `digital_employee_tasks`

这张表承载长期任务对象。

作用：

- 长期工作委派
- 生命周期状态
- 调度信息
- 最近运行信息

建议字段：

- `id`
- `employeeId`
- `status`
- `taskType`
- `goal`
- `scheduleType`
- `scheduleConfig` JSON
- `targetAudience` JSON
- `deliveryChannel`
- `contentScope` JSON
- `toolRequirements` JSON
- `nextRunAt`
- `lastRunAt`
- `lastRunStatus`
- `createdBy`
- `updatedBy`
- `createdAt`
- `updatedAt`

字段说明：

- `status`
  - 首版建议支持：
    - `draft`
    - `active`
    - `paused`
    - `blocked`
    - `completed`
    - `archived`

- `scheduleType`
  - 首版可支持：
    - `once`
    - `daily`
    - `weekly`
    - `custom`

- `scheduleConfig`
  - 首版先用 JSON
- `targetAudience`
  - 先用 JSON 承载
- `contentScope`
  - 先用 JSON 承载
- `toolRequirements`
  - 首版先用 JSON 数组承载

说明：

- 第一阶段先不做 task versioning 表
- 可在应用层先实现“相似任务冲突检测”
- 可考虑为后续冲突检测预留弱去重查询条件：
  - `employeeId + taskType + deliveryChannel + status`

---

### 5. `digital_employee_runs`

这张表承载每次运行实例。

作用：

- 记录一次具体运行
- 区分 conversation / task / event run
- 记录 intent、truth state、错误与结果摘要

建议字段：

- `id`
- `employeeId`
- `taskId` nullable
- `triggerType`
- `status`
- `truthState`
- `intentType`
- `draftType` nullable
- `inputSummary`
- `resultSummary`
- `resultPayload` JSON nullable
- `errorCode` nullable
- `errorMessage` nullable
- `triggeredBy` nullable
- `startedAt`
- `finishedAt` nullable
- `createdAt`

字段说明：

- `triggerType`
  - 首版建议支持：
    - `conversation_run`
    - `task_run`
    - `event_run`

- `status`
  - 首版建议支持：
    - `received`
    - `context_loaded`
    - `intent_decided`
    - `awaiting_clarification`
    - `draft_ready`
    - `executing`
    - `completed`
    - `failed`

- `truthState`
  - 首版建议支持：
    - `已理解`
    - `已生成草稿`
    - `已创建`
    - `已执行`
    - `未完成`

- `draftType`
  - 可用于标识：
    - `identity_update`
    - `task_delegation`
    - `tool_action`

- `resultPayload`
  - 首版用于保留结构化结果，但不要求一开始就强拆表

说明：

- `taskId` 允许为空，因为并非所有 Run 都来自长期任务
- `Run` 是实例对象，不承担任务定义本身

---

### 6. `digital_employee_run_audits`

这张表承载一次 Run 过程中产生的关键审计事件。

作用：

- 记录 Runtime 执行过程中的关键动作
- 支撑追溯、排障、治理

建议字段：

- `id`
- `runId`
- `employeeId`
- `eventType`
- `payload` JSON
- `createdBy` nullable
- `createdAt`

字段说明：

- `eventType`
  - 首版建议至少支持：
    - `intent_decided`
    - `permission_checked`
    - `draft_generated`
    - `task_created`
    - `persona_updated`
    - `execution_failed`
    - `truth_rendered`

- `payload`
  - 首版先保留 JSON，后续可再细分

说明：

- 首版不强求 audit 全量记录每一个细粒度状态迁移
- 先保证关键治理动作有痕迹

---

## 第一阶段暂不单独建表的对象

为保持 foundation 克制，建议第一阶段暂不单独建这些表：

### `digital_employee_memories`

原因：

- 第一阶段先实现 `MemoryWriteRecommendation`
- 不强制实现完整长期记忆系统
- 避免过早把记忆建成复杂治理对象

### `digital_employee_tool_definitions`

原因：

- 首版 ToolDefinition 可先采用代码内 registry
- 平台工具目录无需第一时间数据库化

### `digital_employee_tool_invocations`

原因：

- 首版工具执行痕迹可先折叠进 Run audit / payload
- 等 Runtime 稳定后再细化 invocation 表

### `digital_employee_task_versions`

原因：

- 第一阶段先用覆盖式 task 更新
- 通过 audit 保留变更痕迹
- 版本化留到后续阶段

### `digital_employee_delivery_logs`

原因：

- 第一阶段不以真实生产投递链为主目标
- Delivery 行为可先折叠进 tool execution / audit

---

## 第一阶段数据模型的核心判断

第一阶段并不追求“把未来所有对象都建全”，而是只确保以下最小事实成立：

- 一个 `DigitalEmployee` 有当前 `Persona`
- 一个 `DigitalEmployee` 有管理员集合
- 一个 `DigitalEmployee` 可以拥有多个 `Task`
- 一个 `Task` 可以触发多个 `Run`
- 一个 `Run` 可以记录 truth state、结果与错误
- 一个 `Run` 有关键 `Audit` 事件可追溯

只要这 6 张主表稳定，`vNext foundation` 的第一轮实现就具备足够扎实的落地基础。

---

## 一句话结论

`Digital Employee Agent OS vNext` 第一阶段建议先落地 6 张主表：

- `digital_employees`
- `digital_employee_personas`
- `digital_employee_admins`
- `digital_employee_tasks`
- `digital_employee_runs`
- `digital_employee_run_audits`

其余对象先通过：

- 代码内 registry
- JSON payload
- recommendation 协议

保持轻量，等 Runtime 主闭环跑通后再逐步拆细。
