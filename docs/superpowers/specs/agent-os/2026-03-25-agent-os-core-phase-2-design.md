# Agent OS Core Phase 2 Design

## Summary

Phase 1 已经证明 `agent-os-core` 作为独立内核是成立的：

- `kernel + runtime` 两层结构可运行
- `Contact` 中心化的 runtime 模型可运行
- persistence-free provider 注入方式可运行
- 新 core 不依赖 `digital-employees`

Phase 2 的目标不再是继续补内部骨架，而是定义 core 如何与真实系统接上。

本阶段要解决三件事：

1. `agent-os-core` 如何通过 application ports 访问真实数据与 side effects
2. `agent-os-core` 如何与 persistence adapters 对接
3. `agent-os-core` 如何与 external runtime API adapters 对接

## Goals

Phase 2 设计要完成：

- 明确 application ports 的分层与职责
- 明确 core 与 persistence 之间的桥接方式
- 明确 core 与外部运行面接口之间的桥接方式
- 保证新引入的 adapter 不反向污染 core

本设计不覆盖：

- 具体 MySQL / Drizzle 实现代码
- 具体 Next.js route 代码
- 外部 API 的完整字段清单
- UI / console 集成

## 1. Phase 2 的总原则

### 1. Core 继续只依赖抽象 ports

Phase 1 中的 `RuntimeProviders` 已经证明参数注入可行，但它还偏“实现导向”。

Phase 2 需要把它正式提升成更稳定的 application ports。

原则：

- core 只依赖 port interface
- adapter 负责实现 port
- 不允许 core 直接 import Drizzle / route / auth

### 2. 不把 application port 混成一个大 providers 垃圾桶

Phase 1 的 `RuntimeProviders` 适合快速验证，但 Phase 2 不能无限扩张。

否则它会重新变成一个新的 `service.ts` 风格依赖集合。

Phase 2 需要把 provider 拆成语义清楚的 ports。

### 3. Core 和 adapter 之间要有明确 anti-corruption boundary

无论是：

- 数据库表结构
- 外部 HTTP request
- route DTO
- 旧 `digital-employees` 语义

都不应该直接进入 core。

必须先被转换成：

- `RuntimeInput`
- `RunOutcome`
- machine-readable domain value

## 2. 推荐的新分层

Phase 2 建议在 `agent-os-core` 之外，明确补出一层 application bridge。

推荐分层：

- `agent-os-core`
- `agent-os-application`
- `agent-os-adapters`

### 1. `agent-os-core`

继续只保留：

- contracts
- kernel
- runtime
- policies
- resolvers
- execution

### 2. `agent-os-application`

负责：

- 组织一次 runtime 所需的 ports
- 组装 runtime input
- 调用 core
- 协调 ports 完成上下文加载、结果写入、审计写入

它的职责是：

- application orchestration

而不是：

- domain reasoning

### 3. `agent-os-adapters`

负责：

- persistence adapters
- HTTP / API adapters
- stream adapters
- i18n / presentation adapters

这层才允许出现：

- Drizzle
- Next.js route
- bearer auth
- API DTO

## 3. 推荐的 Application Ports

Phase 2 建议把当前 `RuntimeProviders` 收敛成以下语义更强的 ports。

### 1. `RuntimeContextPort`

负责读取一次运行所需的上下文快照。

最小职责：

- load agent snapshot
- load persona snapshot
- load current contact snapshot
- load memory snapshots
- load tool capabilities

作用：

- 统一替代当前的 `runtimeContext` provider

### 2. `ContactDirectoryPort`

负责联系人解析相关读取。

最小职责：

- 按名称或标识查找候选联系人
- 返回目标联系人最小结构

作用：

- 继续支撑 `contact-resolver`

### 3. `TaskCommandPort`

负责 task 写入命令。

最小职责：

- create task
- update task
- pause task
- resume task

Phase 2 起码先落 `create task`。

### 4. `RunRecordPort`

负责记录 run outcome。

最小职责：

- persist final run outcome
- persist audit trail if needed

### 5. `MemoryCommandPort`

负责 memory suggestion 的落地。

最小职责：

- write memory suggestions
- invalidate / restore memory（后续）

### 6. `ToolExecutionPort`

负责真实 capability 调用。

最小职责：

- execute capability by code
- return normalized capability result

Phase 1 的 `tool-capability-executor` 仍是 stub，Phase 2 需要把它正式 port 化。

## 4. 推荐的 Application Layer Use Cases

在 Phase 2，建议不要让 route 或 persistence adapter 直接调用 `runAgentOsRuntime`。

应该引入一个 application use case，例如：

- `runMessageInteraction`
- `runTaskTrigger`
- `runEventTrigger`

### `runMessageInteraction`

职责：

1. 读取 Agent 与 Contact 上下文
2. 组装 `RuntimeInput`
3. 调用 `agent-os-core`
4. 通过 command ports 落 task / run / memory
5. 返回统一的 application result

这样好处是：

- route adapter 不需要知道 core 内部细节
- persistence adapter 不会反向塑造 core

## 5. Persistence Adapters 设计

### 目标

让真实 MySQL / Drizzle 只存在于 adapter 层。

### 原则

- Drizzle schema 不进入 core
- Drizzle row 不进入 contracts
- adapter 负责 row -> snapshot 的映射
- adapter 负责 command -> insert/update 的映射

### 推荐结构

例如后续可建立：

- `src/lib/agent-os-adapters/persistence/runtime-context-drizzle-adapter.ts`
- `src/lib/agent-os-adapters/persistence/contact-directory-drizzle-adapter.ts`
- `src/lib/agent-os-adapters/persistence/task-command-drizzle-adapter.ts`
- `src/lib/agent-os-adapters/persistence/run-record-drizzle-adapter.ts`
- `src/lib/agent-os-adapters/persistence/memory-command-drizzle-adapter.ts`

### 适配规则

adapter 必须负责：

- 数据库字段映射
- nullability 清洗
- 旧历史字段兼容
- 物理表结构差异隔离

adapter 不应负责：

- 领域规则判断
- truth 推导
- 草稿生成

## 6. External Runtime API Adapters

Phase 2 还需要定义外部运行面如何接 core。

### 原则

- external runtime API 不直接塑造 core
- route adapter 负责：
  - auth
  - request validation
  - DTO -> RuntimeInput 组装
  - RuntimeOutput -> response shaping

### 推荐结构

例如可建立：

- `src/lib/agent-os-adapters/http/run-message-route-adapter.ts`
- `src/lib/agent-os-adapters/http/stream-message-route-adapter.ts`
- `src/lib/agent-os-adapters/http/contact-route-adapter.ts`

### Route Adapter 的职责

只负责：

- 接口鉴权
- 参数校验
- use case 调用
- response/stream 包装

不负责：

- 核心意图判断
- 联系人解析
- task 规则
- truth 规则

## 7. Phase 2 中的 Anti-Corruption Rules

以下内容进入 core 前必须被转换：

### 1. 旧系统语义

例如：

- `digital-employees` 的 viewer/admin 概念
- 旧 truth 中文状态
- 旧 run/read model

### 2. 数据库存储语义

例如：

- 表名
- 物理字段名
- join 结果
- nullable 差异

### 3. 外部接口语义

例如：

- request body
- stream event
- auth token
- pagination / filter params

## 8. Phase 2 的建议实施顺序

### Step 1

把当前 `RuntimeProviders` 整理成正式 application ports 类型。

### Step 2

引入 `agent-os-application` use case 层。

### Step 3

实现 persistence adapters：

- runtime context
- contact directory
- task command
- run record
- memory command

### Step 4

实现 external runtime API adapters：

- sync message
- stream message
- contact CRUD

### Step 5

再考虑旧系统桥接或新平台接入。

## 9. What Phase 2 Should Avoid

### 1. 不要把 adapter 代码塞回 core

一旦开始接 Drizzle/route，最容易犯的错就是直接把实现塞回 core。

### 2. 不要让 use case 重新成为大总控文件

application 层要存在，但不能变成新的巨大 `service.ts`。

### 3. 不要把外部 API 的 DTO 当成 core contract

response shape 和 `RunOutcome` 不是同一个东西。

### 4. 不要太早恢复旧系统兼容

Phase 2 应优先建立新的 bridge，不应急着和旧 `digital-employees` 紧耦合。

## Conclusion

Phase 2 的重点不是继续完善 core 内部逻辑，而是建立 core 与真实世界之间的稳定桥梁：

- application ports
- persistence adapters
- external runtime API adapters

只要这三层桥梁设计正确，`agent-os-core` 就能保持纯净，同时真正进入可落地阶段。
