# 企业数字员工 Agent OS 演进路线图

> Status: Archived
> Superseded by:
> - [2026-03-25-agent-os-overall-closeout.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-os-overall-closeout.md)
> - [2026-03-21-agent-os-tool-marketplace-managed-mcp-roadmap.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-21-agent-os-tool-marketplace-managed-mcp-roadmap.md)

## 目标

这份路线图用于补充 `企业数字员工 Agent OS vNext` 总纲设计，回答一个额外问题：

- 这套系统从第一阶段基础版开始，后续应如何逐步演进成生产级企业数字员工平台

本路线图不替代 vNext 设计文档，也不替代 implementation plan。  
它的作用是：

- 明确阶段边界
- 控制每阶段范围
- 防止过早实现过重能力
- 为后续架构演进保留清晰路径

## 演进原则

整条演进路线建议遵守以下原则：

1. 先做 `正确边界`，再做 `复杂能力`
2. 先做 `可治理`，再做 `更自主`
3. 先做 `结构化对象`，再做 `智能增强`
4. 先做 `单数字员工可用`，再做 `多数字员工协作`
5. 先做 `生产级可信度`，再做 `体验上的高级智能`

## Phase 1：Foundation

### 目标

建立 clean-slate 的企业数字员工基础底座，让系统从一开始就围绕：

- `DigitalEmployee`
- `Persona`
- `Task`
- `Run`
- `Memory`
- `Tool`

来工作，而不是围绕旧 Agent 功能做演化。

### 这一阶段应完成

- 新的 `digital-employees` 域模型
- `Agent OS Kernel` 基础能力
- `Runtime` 轻量执行骨架
- 基本的 `Task / Run` 状态模型
- 最小数字员工目录、详情、对话、任务、运行页面
- 真相表达机制
- 审计记录基础
- 角色驱动的数据可见范围模型
- 管理员角色到能力集合的基础映射模型

### 这一阶段刻意不做

- 高级记忆检索
- retry / recovery engine
- 通用 workflow DSL
- 多数字员工协作
- 重型调度基础设施
- 复杂工具编排

### 成功标志

- 企业可创建多个数字员工
- 管理员可通过对话修改 Persona
- 管理员可通过对话创建长期任务
- 普通成员可与数字员工对话
- 高风险动作具备权限和真相表达约束

## Phase 2：Runtime Hardening

### 目标

把第一阶段的轻量 Runtime 提升为更稳的生产执行中枢。

### 这一阶段应重点增强

- `Run` 状态流转更完整
- `Task` 生命周期治理增强
- 执行失败记录、错误分类、重试策略预留
- 调度扫描与 Runtime 的解耦增强
- 后台执行入口标准化
- truth state 与 run state 的映射固化

### 建议新增能力

- `partially_completed`
- `cancelled`
- 更明确的错误类型
- 更明确的 task block reason
- run transition helpers
- scheduler -> runtime 触发协议

### 成功标志

- 长期任务不再只是“能创建”，而是能稳定执行
- 失败路径可观察、可定位
- Runtime 真正成为技术中心，而不是若干 route 拼装

## Phase 3：Memory and Retrieval

### 目标

把数字员工从“有记忆字段”升级成“有长期认知能力”。

### 这一阶段应重点增强

- 记忆写入门槛固化
- 记忆治理（更正 / 撤销 / 过期 / 复审）
- 结构化 memory retriever
- memory summary builder
- 与 Persona / Task / Run 的关联检索

### 可能的技术增强

- MySQL 结构化检索增强
- 检索抽象层稳定化
- 在确有必要时引入向量检索或 hybrid retrieval

### 注意点

此阶段的前提是：

- 记忆对象模型已经稳定
- 写入规则已经足够清晰

否则不应过早引入 embedding / vector store。

### 成功标志

- 数字员工能够基于长期观察形成更稳定的组织理解
- 记忆不是“越存越脏”，而是逐步可治理、可演进

## Phase 4：Scheduler and Delivery

### 目标

把长期任务从“系统内定义”升级成“可稳定对外交付”。

### 这一阶段应重点增强

- 调度可靠性
- 多渠道发送
- 外部副作用工具治理
- delivery log
- 失败重试与人工介入入口

### 典型能力

- 邮件发送强化
- 钉钉消息发送
- 发送状态跟踪
- 失败重试策略
- 任务阻塞原因恢复

### 成功标志

- 数字员工不只是“会想”，而是“能稳定交付”

## Phase 5：Governance and Operations

### 目标

让系统具备企业级可治理、可运营能力。

### 这一阶段应重点增强

- 权限细化
- 数据可见范围从角色驱动演进到资源授权
- 审计查询
- 管理员治理面板增强
- 运行健康度
- 成本与资源观测
- 任务与数字员工健康状态

### 典型能力

- 同一数字员工对不同角色输出不同粒度的信息
- 某些角色可见组织级汇总但不可见明细
- 资源级别的数据访问控制
- 管理员能力从粗粒度角色演进到可配置能力集合
- 不同管理员拥有不同的 `persona / task / tool / memory` 管理权限
- 谁改了 Persona
- 谁创建了任务
- 某任务最近为什么一直失败
- 某数字员工最近是否异常
- 工具调用频率与成本

### 成功标志

- 数字员工从“能用”升级为“企业敢持续使用”

## Phase 6：Advanced Intelligence

### 目标

在底座稳定之后，再引入更强的高级智能能力。

### 这一阶段才适合考虑

- 多数字员工协作
- subagent 高级执行模式
- 更复杂的多步工具链
- 自动任务拆解
- 更自主的长期规划
- 更复杂的跨记忆推理
- 更强的调度策略优化

### 关于 Subagent 的建议定位

如果未来引入 `subagent`，建议把它定义为：

- `Runtime Engine` 内部的一种高级执行模式

而不是：

- 新的产品级 `DigitalEmployee`

建议的建模方式是：

- 主 `Run`
  - 对用户负责
  - 负责最终 truth state、最终回复与总审计
- `SubRun`
  - 作为主 `Run` 内部的子执行单元
  - 承担特定子角色
  - 例如：
    - `risk_analyst`
    - `report_summarizer`
    - `delivery_preparer`

推荐原则：

- 对外只有一个数字员工
- 对内 Runtime 可为了复杂任务拆出多个 `SubRun`
- 不建议让 `SubRun` 拥有完整独立 Persona / Admin / Task ownership

### 原则

这类能力必须建立在前面几阶段都稳定的基础上。  
否则“更智能”只会放大系统不稳定性。

## 路线图总结

整条演进路线建议理解为：

1. `Foundation`
2. `Runtime Hardening`
3. `Memory and Retrieval`
4. `Scheduler and Delivery`
5. `Governance and Operations`
6. `Advanced Intelligence`

一句话总结：

- 先把数字员工做成 `可信的系统`
- 再把它做成 `强大的智能体`
