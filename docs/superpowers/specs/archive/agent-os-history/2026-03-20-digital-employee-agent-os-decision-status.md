# 企业数字员工 Agent OS 设计状态记录

> Status: Archived
> Superseded by:
> - [2026-03-25-agent-os-overall-closeout.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-os-overall-closeout.md)
> - [2026-03-25-agent-os-technical-design-review.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-os-technical-design-review.md)

## 目标

这份文档用于记录当前 `企业数字员工 Agent OS` 设计工作的状态。

它的用途不是替代总纲设计、prompt 草案或 implementation plan，而是作为一份持续更新的“设计决策状态面板”，用来回答：

- 哪些核心问题已经讨论清楚
- 哪些问题还没完全定稿
- 哪些问题可以延后到实现或后续阶段

后续每一轮重要设计决策，都可以继续更新这份文档。

---

## 当前状态结论

当前 `企业数字员工 Agent OS` 已经从“概念探索”进入“可执行架构设计”阶段。

也就是说：

- 顶层产品心智已经明确
- 核心对象模型已经明确
- Kernel / Runtime / Tool / Memory / Task / Run 的基础边界已经明确
- 第一阶段 vNext foundation 已经具备开工条件

当前剩余未定内容，更多属于实现细节和后续演进细化，而不再是阻塞性架构模糊。

---

## 一、已明确的核心设计

### 1. 双中心原则

已确定：

- 对用户的产品中心是 `DigitalEmployee`
- 对系统的技术中心是 `Digital Employee Runtime Engine`

### 2. 核心对象模型

已确定六个核心对象：

- `DigitalEmployee`
- `Persona`
- `Task`
- `Memory`
- `Tool`
- `Run`

### 3. Persona 模型

已明确：

- `Persona` 是结构化岗位档案，不是模糊人设文本
- 首版建议字段：
  - `name`
  - `identity`
  - `responsibilities`
  - `focusAreas`
  - `communicationStyle`
  - `adminRules`
  - `enabledTools`
  - `memoryPreferences`

### 4. Agent OS Kernel

已明确：

- `Kernel` 采用 `Hybrid Kernel`
- 不只是 prompt 文件
- 包含：
  - `Prompt Layer`
  - `Protocol Layer`
  - `Policy Layer`
  - `Decision Interface`

### 5. Kernel 与 Runtime 契约

已明确：

- Kernel 输出结构化判断
- Runtime 负责真实执行闭环
- 建议通过 `KernelDecisionEnvelope` 交互
- 首版采用分阶段决策，而不是一次模型调用决定所有结果

### 6. Runtime Engine

已明确 Runtime 首版的核心模块：

- `input-router`
- `context-loader`
- `policy-guard`
- `draft-builder`
- `executor`
- `truth-renderer`
- `run-recorder`

### 7. Task / Run 模型

已明确：

- `Task` 是长期委派对象
- `Run` 是一次具体运行实例
- 一个 `Task` 对多个 `Run`
- `Run` 可以没有 `taskId`

同时已明确：

- `Run` 状态模型
- `Task` 生命周期状态模型

### 8. 真相表达机制

已明确：

- 动作型回复必须与系统真实状态一致
- 首版状态标签：
  - `已理解`
  - `已生成草稿`
  - `已创建`
  - `已执行`
  - `未完成`

### 9. 统一系统提示词

已明确：

- 统一系统提示词是 Agent OS Kernel 的共同认知底座
- 已产出 v1 草案
- 已进一步拆出：
  - 固定 prompt sections
  - 动态注入模板规范

### 10. Tool 模型

已明确 Tool 三层结构：

- `ToolDefinition`
- `ToolCapability`
- `ToolInvocation`

同时已明确：

- 查询型 / 动作型工具区分
- `ToolExecutionResult` 统一执行返回协议

### 11. Memory 策略

已明确：

- 以事实为底
- 谨慎沉淀判断
- 记忆必须可解释、可纠正、可过期
- 首版优先结构化存储，不引入向量检索

### 12. 数据可见范围

已明确：

- 同一个数字员工拥有统一认知
- 但输出必须按当前用户可见范围裁剪
- 首版先采用角色驱动模型：
  - `self`
  - `team`
  - `org_summary`
  - `org_detail`

### 13. 管理员模型

已明确：

- 产品上可以先叫“管理员”
- 系统底层按能力集合控制

首版建议能力集合：

- `persona_manage`
- `task_manage`
- `tool_manage`
- `memory_manage`
- `use`

### 14. 技术选型

已明确 5 个关键技术选型：

1. Kernel：Vercel AI SDK + 内部 LLM adapter
2. 协议层：Zod 主导
3. Runtime：同步优先，异步可演进
4. Memory：MySQL 结构化优先
5. Scheduler：DB-backed scheduler

---

## 二、已具备的执行基础

当前已经具备以下文档基础：

### 总纲设计

- `2026-03-19-digital-employee-agent-os-vnext-design.md`

### 第一阶段计划

- `2026-03-19-digital-employee-agent-os-vnext-foundation.md`

### 演进路线图

- `2026-03-20-digital-employee-agent-os-roadmap.md`

### Prompt 草案

- `2026-03-20-digital-employee-agent-os-core-prompt-draft.md`

### Prompt 落地规范

- `2026-03-20-digital-employee-prompt-sections-and-injection-design.md`

因此，当前已经不是“缺设计”，而是“具备从 foundation slice 开始执行的条件”。

---

## 三、尚未完全定稿，但不阻塞 Foundation 的问题

这些问题仍可继续深化，但它们已经不会阻塞第一阶段开工：

### 1. `MemoryWriteRecommendation` 最终字段细节

当前方向明确，但字段可以在实现时继续收敛。

### 2. `ToolActionDraft` 最终 schema

已明确其角色，但最终字段仍可在实现时继续细化。

### 3. `Task` 的版本化策略

当前已明确生命周期，但是否引入任务版本化可后续再定。

### 4. `Run` 的错误分类细化

当前已有状态模型，错误类型可以后续增强。

### 5. truth state 的前端呈现细节

当前已明确状态标签，但页面上如何视觉化展示仍可后续收敛。

### 6. prompt section 的最终文件粒度

当前已建议拆分为多个 section 文件，但也允许首版先以较少文件数落地。

---

## 四、当前不阻塞、但值得后续继续讨论的主题

以下主题重要，但建议放在 foundation 启动之后继续推进：

### 1. 资源级数据授权模型

当前首版采用角色驱动可见范围，后续应演进为资源授权模型。

### 2. 记忆读取策略的精细召回规则

写入策略已较明确，但读取策略仍可更细化。

### 3. 高级恢复 / 重试模型

当前已明确要预留，但不适合首版立刻做重。

### 4. 多数字员工协作

当前路线图中已归入后续高级阶段。

### 5. 外部交付通道的生产级强化

例如邮件 / 钉钉 / 第三方写操作的强韧性设计。

### 6. Subagent 高级执行模式

当前结论已经明确：

- `subagent` 不属于 `Digital Employee Agent OS vNext Foundation` 第一阶段核心对象
- 第一阶段不把 subagent 作为产品层一等主角
- 如果未来引入，最合适的位置是在 `Runtime Engine` 内部，作为一种高级执行模式

当前推荐建模方式：

- 对外仍然只有一个主 `DigitalEmployee`
- 对内由 `Runtime` 在复杂任务执行时拆分：
  - `Run`
  - `SubRun`

也就是说：

- 主 `Run`
  - 对用户负责
  - 承担最终 truth state、最终回复、总审计
- `SubRun`
  - 只承担内部子执行单元职责
  - 例如：
    - `risk_analyst`
    - `report_summarizer`
    - `delivery_preparer`

当前不建议的方向：

- 把 subagent 建成新的产品级 `DigitalEmployee`
- 为 `SubRun` 引入完整独立 Persona / Admin / Task ownership

当前推荐原则：

- `subagent = Runtime 的高级执行能力`
- `SubRun = 主 Run 内部的子执行记录`

---

## 五、当前建议的行动判断

当前建议是：

- 不再继续大范围发散架构问题
- 以 `vNext foundation plan` 为基础开始执行
- 在执行过程中，仅对必要的未定实现细节做局部收敛

也就是说：

- 顶层架构已经足够稳定
- 现在最需要的是把 foundation slice 做出来

---

## 六、后续更新规则

后续建议按以下方式更新这份文档：

### 当出现新的重大设计决策时

补充到：

- `已明确的核心设计`

### 当某个问题从“待讨论”变成“可延后”时

从：

- `尚未完全定稿`

移动到：

- `当前不阻塞、但值得后续继续讨论`

### 当某个主题已经进入正式 roadmap 阶段时

同步在：

- `2026-03-20-digital-employee-agent-os-roadmap.md`

中体现其演进位置。

---

## 一句话总结

当前 `企业数字员工 Agent OS` 设计状态已经达到：

- **架构方向明确**
- **对象模型明确**
- **核心协议明确**
- **技术路线明确**
- **foundation 可开工**

剩余问题已经从“是否知道怎么做”，变成“按什么顺序把它做出来”。 
