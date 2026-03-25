# 企业数字员工 vNext 仓库结构建议

## 目标

这份文档用于回答一个具体问题：

- 在继续使用 Next.js 的前提下，如何拆分当前仓库结构，既保留产品开发效率，又避免 Next.js 绑死 `Digital Employee Runtime`

本建议不要求立刻对现有仓库做全量重构。  
它的目标是：

- 为 `vNext foundation` 提供明确目录边界
- 让新的 `digital-employees` 域从一开始就按正确结构生长
- 让未来 Runtime Engine 独立演进时迁移成本更低

## 顶层原则

建议将当前仓库内与数字员工相关的代码分为四层：

1. `app/`
2. `components/`
3. `lib/digital-employees/`
4. `lib/infra/`

一句话概括：

- `app/` 负责入口
- `components/` 负责 UI
- `lib/digital-employees/` 负责核心业务
- `lib/infra/` 负责底层适配器

## 推荐目录结构

```text
src/
  app/
    console/
      digital-employees/
    digital-employees/
    api/
      digital-employees/

  components/
    digital-employees/

  lib/
    db/
    auth/
    infra/
      llm/
      mail/
      scheduler/
      audit/
    digital-employees/
      types.ts
      service.ts
      kernel/
      runtime/
      tasks/
      runs/
      tools/
      memory/
      prompts/
```

## 各层职责

### 1. `src/app/`

只放：

- 页面
- route handlers
- auth/session 入口
- HTTP 参数解析

例如：

- `src/app/console/digital-employees/*`
- `src/app/digital-employees/*`
- `src/app/api/digital-employees/*`

这层只负责：

- 把 Web 请求转成内部请求对象
- 调用 `service` / `runtime`
- 返回页面或 HTTP 响应

不应负责：

- 意图判断
- 任务规则
- truth state 规则
- tool 执行逻辑
- memory 写入策略

### 2. `src/components/digital-employees/`

只放数字员工相关 UI 组件。

例如：

- 列表
- 表单
- 对话组件
- 任务列表
- Run 列表

不应放：

- 权限判断规则
- Runtime 规则
- Tool 调用逻辑

### 3. `src/lib/digital-employees/`

这是 `vNext` 的核心业务域。

它应当承载：

- `DigitalEmployee`
- `Persona`
- `Task`
- `Run`
- `Kernel`
- `Runtime`
- `Tool`
- `Memory`

这层是未来最可能被抽成独立服务的部分，因此应尽量避免依赖 Next.js 运行时对象。

### 4. `src/lib/infra/`

放所有外部依赖适配器。

例如：

- `llm/vercel-ai-adapter.ts`
- `mail/*`
- `scheduler/*`
- `audit/*`

这层的职责是：

- 把外部服务接入系统
- 让 `digital-employees` 域依赖抽象接口而不是具体实现

## `digital-employees` 域内推荐拆分

建议首版最少拆成：

```text
src/lib/digital-employees/
  types.ts
  service.ts
  kernel/
    index.ts
    intent-decision.ts
    action-draft.ts
    post-action.ts
  runtime/
    input-router.ts
    context-loader.ts
    policy-guard.ts
    draft-builder.ts
    executor.ts
    truth-renderer.ts
    run-recorder.ts
  tasks/
  runs/
  tools/
  memory/
  prompts/
```

## 模块职责建议

### `types.ts`

统一定义核心 domain 对象与状态枚举。

### `service.ts`

提供面向页面/API 的聚合服务：

- 列表
- 详情
- 创建
- 更新
- 任务查询
- Run 查询

### `kernel/`

负责认知规则与结构化判断：

- 意图分类
- 草稿生成
- post-action reasoning

### `runtime/`

负责执行闭环：

- 输入标准化
- 上下文加载
- 权限策略校验
- 草稿转动作
- 真正执行
- truth state 渲染
- Run 记录

### `tasks/`

负责长期任务对象和任务状态逻辑。

### `runs/`

负责 Run 状态、Run 查询、Run 记录结构。

### `tools/`

负责：

- `ToolDefinition`
- `ToolCapability`
- `ToolInvocation`
- `ToolExecutionResult`

### `memory/`

负责：

- Memory 对象模型
- 记忆检索
- 记忆写入建议
- 记忆治理逻辑

### `prompts/`

负责：

- prompt sections
- prompt builder
- 注入模板

## 推荐调用链

建议整体调用链理解为：

```text
Next.js Page / API Route
  -> BFF Adapter
  -> Digital Employee Service / Runtime
  -> Kernel
  -> Infra Adapters
```

也就是说：

- Next.js 负责入口
- Runtime 负责行为中枢
- Kernel 负责认知判断
- Infra 负责外部能力接入

## 关键边界约束

### 1. `app/` 不定义核心业务规则

页面和 route 只做：

- 请求接收
- session -> user context 转换
- service / runtime 调用
- 响应返回

### 2. `digital-employees/` 不依赖 Next.js 对象

核心域不应依赖：

- `NextRequest`
- `NextResponse`
- server component context

Runtime 输入输出应全部为纯 TypeScript / Zod 对象。

### 3. 调度与后台执行不应绑在页面语义上

即使首版 cron 仍通过 Next.js route 进入，也应做到：

- route 只是触发入口
- Runtime 才是业务执行中心

### 4. 外部服务统一走 `infra/`

不要让 Runtime 直接散落调用：

- 邮件 SDK
- LLM SDK
- 第三方接口

统一通过 adapter 进入。

## 迁移策略建议

首版不建议立即对现有仓库做全量重构，而应采用：

- 新域并存
- 旧域暂留
- 新功能只进入 `digital-employees`
- 后续再决定旧 `agents` 是否逐步淘汰

也就是说：

- `agents/` 是历史或过渡实现
- `digital-employees/` 是 vNext 主线

## 总结

继续使用 Next.js 没问题，但必须明确：

- Next.js 只拥有入口
- Runtime 才拥有核心

一句话总结这份仓库结构建议：

- **让 Next.js 留在最外层，让 `digital-employees` 成为真正的中间核心，让 `infra` 承接外部依赖。**
