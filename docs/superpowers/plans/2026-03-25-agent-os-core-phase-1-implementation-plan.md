# Agent OS Core Phase 1 Implementation Plan

## 目标

Phase 1 的目标不是实现完整的 Agent OS 产品能力，而是建立一个全新的、独立的、可测试的 `agent-os-core` 骨架。

完成后应满足：

- 存在独立的 `src/lib/agent-os-core/`
- 具备独立的 `contracts`
- 具备独立的 `kernel + runtime` 两层结构
- 具备 `contact-resolver + contact-access-policy`
- 不依赖 `digital-employees`
- 不接 UI / route / db / auth
- 能从 `RuntimeInput` 跑出稳定的 `RuntimeOutput`

## 范围

本阶段只做 core 本身。

包含：

- 核心 contracts
- kernel 最小实现
- runtime 主链路骨架
- contact resolver
- contact access policy
- 最小 execution
- 最小 truth 渲染
- 核心单测

不包含：

- Next.js route
- SSE / stream adapter
- Drizzle / MySQL persistence
- Agent API Key
- UI / 中文文案 / display label
- integration marketplace
- conversation read model

## 目录目标

本阶段结束后应至少存在：

```text
src/lib/agent-os-core/
  contracts/
    state-codes.ts
    agent.ts
    persona.ts
    contact.ts
    task.ts
    memory.ts
    tool.ts
    draft.ts
    truth.ts
    run.ts
    runtime-input.ts
    runtime-output.ts

  kernel/
    decide-intent.ts
    build-draft.ts
    post-action.ts
    index.ts

  runtime/
    load-context.ts
    resolve-contacts.ts
    enforce-policy.ts
    execute.ts
    render-truth.ts
    emit-outcome.ts
    run-agent-os-runtime.ts
    index.ts

  policies/
    contact-access-policy.ts
    task-policy.ts
    memory-policy.ts
    tool-capability-policy.ts

  resolvers/
    contact-resolver.ts

  execution/
    draft-executor.ts
    tool-capability-executor.ts
```

## 实施任务

### Task 1：创建目录骨架

创建：

- `src/lib/agent-os-core/contracts`
- `src/lib/agent-os-core/kernel`
- `src/lib/agent-os-core/runtime`
- `src/lib/agent-os-core/policies`
- `src/lib/agent-os-core/resolvers`
- `src/lib/agent-os-core/execution`

创建最小入口：

- `src/lib/agent-os-core/kernel/index.ts`
- `src/lib/agent-os-core/runtime/index.ts`

完成标准：

- 目录结构固定
- 不引入任何旧目录依赖

### Task 2：写状态码与核心契约

实现：

- `contracts/state-codes.ts`
- `contracts/agent.ts`
- `contracts/persona.ts`
- `contracts/contact.ts`
- `contracts/task.ts`
- `contracts/memory.ts`
- `contracts/tool.ts`
- `contracts/draft.ts`
- `contracts/truth.ts`
- `contracts/run.ts`
- `contracts/runtime-input.ts`
- `contracts/runtime-output.ts`

关键要求：

- 全英文 machine-readable code
- 不出现 UI / route / db / auth 语义
- `currentContact` 与 `ResolvedTargetContact` 分开建模
- `Memory.scope` 只允许 `agent | contact`

完成标准：

- 契约层只表达 core 语义
- 无中文协议值
- 无循环依赖

### Task 3：定义 kernel 接口并写最小实现

实现：

- `kernel/decide-intent.ts`
- `kernel/build-draft.ts`
- `kernel/post-action.ts`
- `kernel/index.ts`

第一版先支持：

- 普通消息
- `task_create`
- `task_update`
- `clarification`

第一版 `buildDraft` 只需要支持：

- `type: "none"`
- `type: "task"`

第一版 `postAction` 只需要支持：

- 空或简单 `memorySuggestions`
- `truthHint`

完成标准：

- `kernel` 只依赖 contracts
- 不查数据库
- 不做联系人真实绑定
- 不执行工具

### Task 4：定义 resolver 和 policy 契约

实现：

- `resolvers/contact-resolver.ts`
- `policies/contact-access-policy.ts`

第一版 `contact-resolver` 支持状态：

- `resolved`
- `not_found`
- `ambiguous`
- `incomplete`

第一版 `contact-access-policy` 支持权限：

- `chat_use_self`
- `memory_use_self`
- `task_create_self`
- `target_other_contacts`
- `view_other_contacts`

完成标准：

- resolver 只做解析，不做执行
- policy 只做规则判断，不产中文文案
- policy 输出 machine-readable 结果

### Task 5：写 runtime 主链路骨架

实现：

- `runtime/load-context.ts`
- `runtime/resolve-contacts.ts`
- `runtime/enforce-policy.ts`
- `runtime/execute.ts`
- `runtime/render-truth.ts`
- `runtime/emit-outcome.ts`
- `runtime/run-agent-os-runtime.ts`
- `runtime/index.ts`

主链路固定为：

1. `loadContext`
2. `decideIntent`
3. `resolveContacts`
4. `enforcePolicy`
5. `buildDraft`
6. `execute`
7. `postAction`
8. `renderTruth`
9. `emitOutcome`

完成标准：

- 顺序固定
- 所有阶段只通过 contracts 传值
- `run-agent-os-runtime.ts` 是唯一总入口

### Task 6：实现最小 execution

实现：

- `execution/draft-executor.ts`
- `execution/tool-capability-executor.ts`
- `runtime/execute.ts`

第一版只支持：

- 无动作完成
- task draft 创建成功
- task draft 因缺条件不执行

说明：

- `tool-capability-executor` 可以先用 stub
- 暂不接外部工具

完成标准：

- `ExecutionResult` 结构稳定
- 不引入真实基础设施依赖
- `usedToolCapabilityCodes` 有统一出口

### Task 7：实现 truth 渲染规则

实现：

- `runtime/render-truth.ts`

第一版映射规则：

- `completed + no action` -> `understood`
- `completed + draft only` -> `drafted`
- `completed + internal create/update` -> `created`
- `completed + external action` -> `executed`
- `awaiting_clarification / blocked / failed` -> `incomplete`

完成标准：

- 不输出中文 truth
- 不拼 UI 文案
- 只输出 `state + reasonCode + summary?`

### Task 8：写核心测试套件

新增测试建议：

- `contracts.test.ts`
- `kernel/decide-intent.test.ts`
- `kernel/build-draft.test.ts`
- `resolvers/contact-resolver.test.ts`
- `policies/contact-access-policy.test.ts`
- `runtime/run-agent-os-runtime.test.ts`

必须覆盖场景：

1. 普通消息 -> `understood`
2. 创建面向自己的任务 -> `created`
3. 引用其他联系人但无权限 -> `blocked`
4. 引用其他联系人且重名 -> `awaiting_clarification`
5. 引用其他联系人且缺邮箱 -> `awaiting_clarification`
6. 有权限且唯一命中 -> task draft 或 create 成功

完成标准：

- 核心 contracts 可用
- runtime 主链路可测
- resolver 与 policy 有明确行为保障

### Task 9：建立 Phase 1 退出条件

Phase 1 只有在以下条件全部满足时才算完成：

- `agent-os-core` 不依赖 `digital-employees`
- 没有中文协议值
- 没有 route / auth / db / UI 类型
- 主链路固定可运行
- 核心测试通过
- `contact-resolver + contact-access-policy` 已进入主链路

## 执行顺序

推荐顺序：

1. Task 1
2. Task 2
3. Task 3
4. Task 4
5. Task 5
6. Task 6
7. Task 7
8. Task 8
9. Task 9

## 验证策略

本阶段不跑产品级验证，只跑 core 级验证。

应优先执行：

- TypeScript 类型检查覆盖新目录
- `agent-os-core` 单元测试
- runtime pipeline 集成测试

本阶段不要求：

- 页面联调
- route 层联调
- 数据库迁移验证
- e2e

## 风险与约束

### 风险 1：过早接入旧目录

如果 Phase 1 就开始复用 `digital-employees` 内部实现，会重新引入旧产品语义污染。

约束：

- 新 core 不引用旧 runtime / service / chat helper

### 风险 2：过早接入路由与 stream

如果太早接 route adapter，会让 HTTP/SSE 契约反向塑形 core。

约束：

- Phase 1 不做 route / stream

### 风险 3：过早接入数据库

如果太早把 Drizzle schema 放进 core，会把 persistence 细节和领域模型绑定。

约束：

- Phase 1 只定义 contracts，不定义持久化实现

## 结论

Phase 1 的核心目标不是“做出能上线的 Agent 产品”，而是：

- 先建立一个纯净、独立、可运行、可测试的 `agent-os-core` 骨架
- 先把 `contracts + kernel + runtime` 这条主骨架立住
- 再在后续阶段接 route、auth、db、stream、tool infra 与产品层
