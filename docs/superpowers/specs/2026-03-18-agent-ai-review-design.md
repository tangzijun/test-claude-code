# Agent AI Review Design

## Summary

本次设计的目标，是把“日报审核 Agent”当前的规则型审核执行器升级为真正的大模型审核执行器，同时保留现有规则逻辑作为稳定 fallback。

升级后，Agent 审核单篇日报时不再主要依赖本地规则评分，而是通过模型生成结构化审核结果，再将该结果用于：

- 员工可读的审核反馈
- Agent 执行记录摘要
- HR / 老板 / 中层报告聚合

## Scope

本次只升级“单篇日报审核执行器”，不改 Agent 平台的权限模型、触发器模型、run 生命周期，也不接历史趋势分析、知识库增强或多轮追问。

保留当前 mock 日报输入、event / chat / cron 触发链路、run 记录和报告生成框架。

## Output Contract

首版审核结果固定为结构化 JSON，字段如下：

- `score`
  - `0-100`
- `strengths`
  - 1-3 条日报优点
- `issues`
  - 1-3 条表达问题或信息不足点
- `risks`
  - 1-3 条风险、阻塞、延期、异常项
- `suggestions`
  - 2-4 条改进建议
- `summary`
  - 一段适合直接展示的自然语言总结

系统内部以结构化字段为准，前端展示时直接使用 `summary`，不额外解析第二份自由文本。

## Execution Flow

日报审核执行流程升级为：

1. 接收标准日报记录
2. 构造系统提示词和用户输入
3. 要求模型返回固定 JSON 结构
4. 解析模型返回结果
5. 解析成功：
   - 生成标准化 review 对象
   - 继续交给报告生成器汇总
6. 解析失败或模型调用失败：
   - 回退到现有规则型审核逻辑
   - 仍产出完整 review 对象

## Prompt Design

提示词边界建议固定为：

- 模型身份：企业日报审核助手
- 审核维度：
  - 完成情况是否清晰
  - 风险项是否明确
  - 下一步计划是否可执行
  - 是否存在空话、套话、信息缺失
- 输出要求：
  - 只能返回合法 JSON
  - 不输出 Markdown 代码块
  - 不虚构日报未提及事实
  - 若信息不足，也必须输出完整结构，并在 `issues` / `suggestions` 中明确指出

## Code Placement

核心改动建议集中在以下文件：

- `src/lib/agents/templates/daily-report-review.ts`
  - 增加：
    - 审核提示词构造
    - AI 审核调用
    - 结构化输出解析
    - fallback 逻辑

- `src/lib/agents/types.ts`
  - 扩展 review 结果类型，支持：
    - `strengths`
    - `issues`
    - `risks`
    - `suggestions`
    - `summary`

- `src/lib/agents/runs.ts`
  - 仅在需要时调整 run summary 适配新结构

- `src/lib/agents/daily-report-review.test.ts`
  - 增加：
    - 模型输出解析成功测试
    - 非法 JSON fallback 测试
    - 报告生成兼容性测试

## Fallback Strategy

首版必须保留当前规则审核器，作为 fallback。

优先级：

1. AI 审核成功
   - 使用模型结构化结果
2. AI 返回内容不合法
   - 记录日志
   - 使用规则型审核
3. AI 调用异常
   - 使用规则型审核

目标是：

- 让系统获得真实 AI 审核能力
- 又不因为模型抖动导致 run 失败或页面不可用

## Report Compatibility

当前报告生成器继续消费 review 结果，但后续会优先使用新字段：

- `risks` 用于高风险汇总
- `issues` 用于低质量日报识别
- `suggestions` 用于改进建议聚合
- `summary` 用于执行记录页和员工反馈展示

首版不要求重写整套报告逻辑，但要确保旧路径仍兼容。

## Error Handling

重点处理这些情况：

- 模型返回空内容
- 模型返回非法 JSON
- 模型漏字段
- 模型分数越界
- 模型调用抛错

这些情况下都不应让执行链直接失败，而应回退到规则审核，并给出完整结构。

## Acceptance Criteria

完成后应满足：

1. 单篇日报审核默认走 AI 审核执行器
2. 返回结构包含：
   - `score`
   - `strengths`
   - `issues`
   - `risks`
   - `suggestions`
   - `summary`
3. 执行记录页显示的摘要来自 `summary`
4. 报告生成仍然能工作
5. AI 输出异常时，系统自动回退到规则审核
6. 现有 Agent mock 触发链路和 E2E 用例继续通过

## Non-Goals

本次明确不做：

- 历史日报趋势分析
- 多日对比打分
- 多轮审稿对话
- 知识库增强审核
- 模型驱动的 Agent 配置修改
- 非日报类 Agent 的 AI 审核模板

## Next Step

这份 spec 确认后，下一步进入 implementation plan，优先拆成：

1. 类型与测试补齐
2. AI 审核调用与 JSON 解析
3. fallback 逻辑接回现有规则审核器
4. 兼容 run summary 与报告生成
