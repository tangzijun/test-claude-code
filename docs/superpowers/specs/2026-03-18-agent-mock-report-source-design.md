# Agent Mock Report Source Design

## Summary

本次设计的目标，是在接入真实钉钉应用之前，为“日报审核 Agent”补上一层可替换的日报数据源抽象，并先提供一个 `mock` provider 作为首版实现。

这样做的目的不是长期保留 mock，而是让 Agent 平台的执行链路提前具备“来自外部日报事件”的能力，同时避免把假数据散落在 chat、cron、event route 和页面按钮里。等后续接入真实钉钉时，只需要新增 `dingtalk` provider，并把 provider 选择切过去，不需要重写 Agent 主链路。

## Scope

本次只覆盖“日报数据源 mock 层”，不接真实钉钉应用，不做签名校验，不处理钉钉鉴权，不新建独立日报原文表。

首版支持两种 mock 触发方式：

1. 管理者在 Agent 详情页点击“模拟日报事件”
2. 通过测试 API 手动推送一条 mock 日报

最小日报字段固定为：

- `employeeId`
- `employeeName`
- `departmentName`
- `submittedAt`
- `content`

## Architecture

### 1. Report Source Abstraction

新增日报数据源层，作为 Agent 执行器与具体数据来源之间的边界。

建议结构：

- `src/lib/agents/report-sources/types.ts`
  - 定义标准日报记录类型
  - 定义 provider 接口
- `src/lib/agents/report-sources/mock.ts`
  - mock provider 实现
- `src/lib/agents/report-sources/index.ts`
  - provider 选择入口

首版 provider 接口只覆盖日报审核 Agent 当前需要的三种场景：

- 生成一条“日报事件”输入
- 获取某个日期的日报列表
- 根据对话查询构造一条或一组日报记录

这样后续接入真实钉钉时，chat / cron / hook 三条路径都可以继续复用这层接口。

### 2. Mock Provider

`mock` provider 负责：

- 生成默认日报内容
- 合并外部传入的覆盖字段
- 输出标准化后的日报记录结构

默认 mock 数据建议稳定且可读，例如：

- 销售部员工张三
- 技术部员工李四
- 日报内容包含完成项、风险项、下一步计划

这样便于稳定验证日报审核评分、风险识别和三类报告生成。

### 3. Existing Flow Integration

本次会把当前系统里分散的“假日报数据”统一收口到 provider：

- `src/lib/agents/chat.ts`
  - 对话查询场景改为通过 provider 构造日报记录
- `src/app/api/cron/agents/daily-report/route.ts`
  - 定时批量场景改为通过 provider 获取某日日报列表
- mock 事件触发 route
  - 改为通过 provider 生成单条事件日报

这样首版虽然依然是 mock，但执行主链已经和未来真实接入形态一致。

## API Design

新增接口：

- `POST /api/agents/[id]/mock-daily-report`

职责：

- 校验当前用户已登录
- 校验当前用户对该 Agent 具有 `manage` 权限
- 校验 Agent 状态允许执行
- 使用 mock provider 生成一条标准日报
- 走统一 `event` run 执行链路
- 返回：
  - `runId`
  - `summary`
  - `reportCount`
  - `reviewCount`

请求体支持两种模式：

1. 空 body
   - 使用默认 mock 日报
2. 部分字段覆盖
   - 允许传入：
     - `employeeId`
     - `employeeName`
     - `departmentName`
     - `submittedAt`
     - `content`

不要求调用方提供完整对象，provider 负责补齐默认值。

## UI Changes

在 `src/app/console/agents/[id]/page.tsx` 的 Agent 详情页增加一个“模拟日报事件”按钮。

规则：

- 仅 `canManage = true` 的用户可见
- 点击后调用 `POST /api/agents/[id]/mock-daily-report`
- 成功后提示“已创建模拟日报 run”
- 推荐提供跳转到执行记录页的入口

这会让产品、开发和测试在没有真实钉钉应用时，也能完整验证：

- 事件触发 run
- 日报审核结果
- 三类报告生成
- 执行记录可见

## Validation Rules

mock provider 输出的日报记录必须满足：

- `employeeId` 非空
- `employeeName` 非空
- `submittedAt` 可被解析为有效时间
- `content` 非空

如果调用方传入的字段缺失，则补默认值；如果传入值明显非法，则返回 400。

## Error Handling

重点覆盖这些错误：

- 用户未登录：返回 401
- Agent 不存在：返回 404
- 用户无管理权限：返回 403
- Agent 处于 `paused` 或 `archived`：拒绝执行
- mock payload 非法：返回 400
- run 创建或执行失败：返回 500，并记录错误信息

页面按钮触发失败时，前端需要显示明确错误，不应静默失败。

## Acceptance Criteria

完成后应满足：

1. Agent 详情页可见“模拟日报事件”按钮
2. 管理者点击按钮可创建一条新的 `event` run
3. `POST /api/agents/[id]/mock-daily-report` 可手动推送 mock 日报
4. mock event run 会生成审核结果和三类报告
5. chat / cron / mock-event 三条路径统一使用 provider 层生成日报输入
6. 执行记录页能看到新生成的 event run
7. 后续接入真实钉钉时，只需要新增 provider，而不是重写 Agent 执行主链

## Non-Goals

本次明确不做：

- 真实钉钉开放平台接入
- 钉钉签名校验
- 钉钉回调重试策略
- 日报原文独立持久化
- 多 provider 动态切换 UI
- 非日报类 Agent 的数据源抽象

## Next Step

这份 spec 确认后，下一步进入 implementation plan，优先落地：

1. report source types / mock provider / provider resolver
2. mock API
3. Agent 详情页按钮
4. chat / cron / event 对 provider 的统一接入
