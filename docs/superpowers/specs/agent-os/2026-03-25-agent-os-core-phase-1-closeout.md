# Agent OS Core Phase 1 Closeout

## Summary

`agent-os-core` 的 Phase 1 已经建立起一个独立于 `digital-employees` 的新内核骨架。

当前阶段的目标不是实现完整产品，而是验证新架构是否成立。到目前为止，这个目标已经达到：

- 已存在独立的 `src/lib/agent-os-core/`
- 已建立独立的 `contracts`
- 已建立独立的 `kernel + runtime` 两层结构
- 已引入 `contact-resolver + contact-access-policy`
- 已建立 persistence-free provider 注入口
- 未依赖 `digital-employees`
- 未引入 route / auth / db / UI 语义

## Delivered

### 1. Core Contracts

已建立独立 contracts 层：

- `state-codes`
- `runtime-codes`
- `agent`
- `persona`
- `contact`
- `task`
- `memory`
- `tool`
- `draft`
- `truth`
- `run`
- `runtime-input`
- `runtime-output`
- `providers`

当前 contracts 特征：

- 使用英文 machine-readable code
- `reasonCode` 与 `summaryCode` 已从裸 `string` 收窄为常量派生类型
- 已提供统一导出入口

### 2. Kernel

已建立最小 kernel：

- `decide-intent`
- `build-draft`
- `post-action`

当前 kernel 职责：

- 判断意图
- 生成最小 draft
- 在执行后生成 truth hint 与 memory suggestions

当前明确保持的边界：

- kernel 不查数据库
- kernel 不绑定真实联系人
- kernel 不直接执行工具

### 3. Runtime

已建立最小 runtime 主链路：

1. `loadContext`
2. `decideIntent`
3. `resolveContacts`
4. `enforcePolicy`
5. `buildDraft`
6. `execute`
7. `postAction`
8. `renderTruth`
9. `emitOutcome`
10. `persistOutcome`

当前 runtime 已支持：

- 普通消息 -> `understood`
- task create -> `created`
- 无权限引用其他联系人 -> `blocked`
- 目标联系人缺失 -> `awaiting_clarification`
- 目标联系人歧义 -> `awaiting_clarification`
- 目标联系人缺字段 -> `awaiting_clarification`
- Agent inactive -> `blocked`
- Current contact blocked -> `blocked`

### 4. Resolver And Policy

已建立：

- `contact-resolver`
- `contact-access-policy`
- `task-policy`
- `memory-policy`
- `tool-capability-policy`

当前最重要的正式行为：

- `contact-resolver` 已支持：
  - `resolved`
  - `not_found`
  - `ambiguous`
  - `incomplete`

- `contact-access-policy` 已支持：
  - `task_create_self`
  - `target_other_contacts`
  - `view_other_contacts`

并已明确：

- 是否允许执行目标联系人操作
- 是否进入 clarification
- 是否进入 blocked

### 5. Execution

已建立：

- `draft-executor`
- `tool-capability-executor`

当前 execution 仍是最小实现，但运行边界已经正确：

- `runtime/execute` 已下沉调用 `draft-executor`
- `tool-capability-executor` 仍是 stub

### 6. Persistence-Free Providers

当前 Phase 1 已支持以下 provider 注入口：

- `runtimeContext`
  - `loadPersona`
  - `loadMemories`
  - `loadToolCapabilities`

- `contactDirectory`
  - `findByName`

- `taskStore`
  - `createTask`

- `runRecorder`
  - `record`

- `memorySink`
  - `writeSuggestions`

这意味着：

- core 现在可以接收外部 adapter 提供的上下文与 side effect 能力
- 但仍不依赖数据库实现

## Verified Behaviors

当前已通过测试验证的行为包括：

1. 普通消息返回 `understood`
2. 当前联系人给自己创建任务可成功返回 `created`
3. 当前联系人无权引用其他联系人时返回 `blocked`
4. 目标联系人未命中时返回 `awaiting_clarification`
5. 目标联系人歧义时返回 `awaiting_clarification`
6. 目标联系人缺执行字段时返回 `awaiting_clarification`
7. Agent inactive 时 runtime 直接 `blocked`
8. Current contact blocked 时 runtime 直接 `blocked`
9. `contactDirectory` provider 可覆盖默认联系人解析逻辑
10. `runtimeContext` provider 可补充缺失 persona / memory / toolCapabilities
11. `taskStore` provider 可接管 task 创建并回填 `taskId`
12. `runRecorder` provider 可记录最终 `RunOutcome`
13. `memorySink` provider 可接管 `memorySuggestions`

## Current Repository Shape

当前已存在：

- `src/lib/agent-os-core/contracts`
- `src/lib/agent-os-core/kernel`
- `src/lib/agent-os-core/runtime`
- `src/lib/agent-os-core/policies`
- `src/lib/agent-os-core/resolvers`
- `src/lib/agent-os-core/execution`

并已建立目录级导出收口。

## What Phase 1 Explicitly Does Not Solve

Phase 1 仍然没有解决以下内容：

### 1. Real Persistence

当前只有 provider contracts，没有：

- Drizzle repository
- MySQL adapter
- schema mapping

### 2. Route / Transport Layer

当前没有：

- HTTP adapter
- SSE / stream adapter
- request / response DTO
- API error envelope

### 3. Real Tooling / Integration Execution

当前没有：

- 真实 tool capability 调用
- 托管集成 bridge
- callback / wrapper runtime

### 4. Full Task / Memory Governance

当前只有最小行为，还没有：

- task update / pause / resume
- memory invalidation / restore / governance
- richer execution policies

### 5. Product Layer Integration

当前没有：

- 任何 UI read model
- 任何控制台视图
- 任何 `digital-employees` 适配桥

## Open Gaps Before Phase 2

进入 Phase 2 前，仍有几个关键缺口需要明确：

### 1. Provider Model 是否继续统一

当前 provider 已有多个入口：

- `runtimeContext`
- `contactDirectory`
- `taskStore`
- `runRecorder`
- `memorySink`

Phase 2 需要明确：

- 是否继续保持一个统一 `RuntimeProviders`
- 是否要分成更明确的 application ports

### 2. Execute 阶段是否继续拆分

当前 `execute` 已经下沉到 `draft-executor`，但还没有真正连接：

- tool capability execution
- richer task lifecycle

### 3. RunOutcome 是否需要进一步标准化

当前 `RuntimeOutput` 仍直接等于 `RunOutcome`。

Phase 2 可能需要明确：

- 是否保持这一层不变
- 是否把 persistence-facing outcome 与 adapter-facing outcome 再拆开

### 4. Application Layer 是否需要显式建立

当前 core 已经有 provider 注入口，但还没有单独的 application bridge。

Phase 2 需要决定：

- 是否建立 `agent-os-application`
- 还是继续在 adapter 层直接组装 providers

## Recommended Next Step

Phase 1 结束后，最合理的下一步不是继续向内核里堆更多业务细节，而是进入 Phase 2 的边界设计：

1. 定义 repository / provider / sink 的正式 application ports
2. 设计 `agent-os-core` 到真实 persistence adapter 的桥接方式
3. 设计 `agent-os-core` 到外部 runtime API 的 adapter 方式

## Conclusion

Phase 1 已经证明：

- 新的 `agent-os-core` 架构是成立的
- `kernel + runtime` 两层结构可工作
- `Contact` 中心化的 runtime 模型可工作
- persistence-free provider 注入方案可工作
- 新 core 可以在完全不依赖 `digital-employees` 的情况下独立演进

因此，后续工作不应再回到旧目录做“渐进清洗”，而应以当前 `agent-os-core` 为唯一新内核继续推进。
