# 企业数字员工核心迁移路线图

## 目标

这份文档用于回答一个关键技术问题：

- 在继续使用 Next.js 的前提下，数字员工核心应该如何逐步迁移为更独立的运行时系统

本路线图的目标不是立刻推动“拆服务”或“换语言”，而是明确：

- 当前如何让核心具备可迁移性
- 后续如何从同仓模块演进成独立运行时
- 在什么阶段才值得考虑独立服务甚至更换语言

## 核心原则

迁移策略建议遵守以下原则：

1. 先让核心 `可脱离 Next.js`
2. 再让核心 `可被多个入口复用`
3. 再让核心 `可被独立部署`
4. 最后才考虑是否需要 `更换语言`

一句话概括：

- 先迁边界
- 再迁进程
- 最后才迁语言

## Phase 1：模块内独立

### 目标

让数字员工核心在当前仓库内具备独立边界，但暂不拆出进程。

### 关键动作

- 所有核心逻辑收敛到 `src/lib/digital-employees/`
- `Kernel / Runtime / Tool / Memory / Task / Run` 全部以纯对象交互
- 核心模块不依赖：
  - `NextRequest`
  - `NextResponse`
  - server component context
- route/page 只做入口适配

### 这一步的判断标准

- Runtime 可以在不依赖 Next.js 对象的情况下运行
- Next.js 只是一个入口，不再是核心承载体

## Phase 2：进程内多入口

### 目标

让同一套 Runtime 能被多个入口调用，而不仅仅是 Web route。

### 关键动作

为 Runtime 增加多种调用入口：

- Next.js API route
- cron 触发入口
- CLI / script
- 后台 worker 入口

### 这一步的判断标准

- Runtime 已经不再属于“Web 逻辑”
- Web、调度、脚本都只是不同触发源

### 意义

这一步是“半独立服务化”的关键。  
即使还没有拆服务，核心在逻辑上已经脱离了页面和 HTTP。

## Phase 3：包级独立

### 目标

把数字员工核心抽成独立 package，而不是继续深埋在 Next.js 应用目录中。

### 典型形态

例如：

- `packages/digital-employee-core`
- `packages/digital-employee-runtime`

Next.js 应用继续负责：

- 产品 UI
- BFF
- session -> user context 转换

而 worker / scheduler / script 也都复用同一套核心包。

### 这一步的判断标准

- Runtime 已经在仓库结构上与 Next.js 外壳解耦
- Web 入口和后台入口都依赖同一套核心包

### 说明

在很多情况下，走到这一步已经足够，不一定需要继续拆独立服务。

## Phase 4：服务级独立

### 目标

当 Runtime、调度、投递、恢复、长任务状态等复杂度继续上升时，再把核心拆成独立运行服务。

### 可能的服务拆分

- `digital-employee-runtime`
- `digital-employee-scheduler`
- `digital-employee-delivery-worker`

### 适合进入这一阶段的信号

- 长期任务和后台执行量显著增加
- 调度 / 重试 / 恢复逻辑明显变重
- Runtime 已经不适合再由 Next.js 进程承载
- 需要更明确的资源隔离和部署独立性

## 关于语言迁移

### 当前建议

首版和中期都不建议因为“未来可能要独立”而提前更换开发语言。

原因：

- 当前最关键的问题是边界和模型，而不是语言瓶颈
- TypeScript 仍然非常适合：
  - Kernel 协议
  - Zod 校验
  - Runtime 边界对象
  - 与现有 Next.js 产品壳协作

### 什么时候才值得重新评估语言

只有当出现下面这些信号，再考虑是否需要迁移核心语言：

- 高并发后台任务复杂度显著上升
- worker / scheduler 长期运行逻辑明显变重
- 恢复 / 重试 / 执行状态机规模变大
- 团队已有成熟的非 TypeScript 后端能力
- TypeScript 生态在核心运行时问题上明显成为瓶颈

### 迁移顺序建议

如果未来真的要换语言，建议按以下顺序迁移：

1. 先迁 `scheduler / worker` 入口
2. 再迁 `runtime executor`
3. 最后再评估是否需要迁 `kernel / memory / tool adapters`

不要优先迁：

- UI
- prompt 资产
- 目录页和管理页

## 路线总结

建议把数字员工核心迁移路线理解为：

1. 模块内独立
2. 进程内多入口
3. 包级独立
4. 服务级独立
5. 必要时才考虑语言迁移

一句话总结：

- **先把核心做成可脱离 Next.js 的 TypeScript 运行时，再决定是否需要独立服务，最后才考虑是否真的要换语言。**
