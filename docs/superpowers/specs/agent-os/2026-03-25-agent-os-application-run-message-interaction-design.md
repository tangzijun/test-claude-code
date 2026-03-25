# Agent OS Application Run Message Interaction Design

## Summary

在 `agent-os-core` 之外，需要一层明确的 application 层来组织真实业务请求。

当前最重要的第一个 application use case 是：

- `run-message-interaction`

它表示：

- 某个联系人向某个 Agent 发送一条消息
- 系统需要围绕这条消息完成一次完整的 Agent OS 运行

该 use case 不属于：

- core
- HTTP route
- UI

它属于 application orchestration。

## Goals

本设计要明确：

1. `run-message-interaction` 的职责
2. 该 use case 的输入输出
3. 该 use case 所依赖的 application ports
4. 该 use case 如何调用 `agent-os-core`
5. 该 use case 与 adapter/core 的边界

本设计不覆盖：

- 具体 HTTP route 代码
- 具体 Drizzle adapter 代码
- stream response 设计
- UI message rendering

## 1. 为什么需要这个 Use Case

如果没有 application use case，系统通常会退化成两种坏结构之一：

### 1. route 直接调用 core

后果：

- route 层开始负责加载上下文
- route 层开始负责 side effect 写入
- route 层越来越像 application service

### 2. core 直接承担上下文和 side effect 组织

后果：

- core 被 persistence / adapter 污染
- `agent-os-core` 不再纯净

因此需要一个中间层：

- `run-message-interaction`

来专门处理：

- 上下文加载
- `RuntimeInput` 组装
- core 调用
- 结果委托写入

## 2. Use Case 的定位

`run-message-interaction` 是 application 层入口。

它的职责是：

1. 从 ports 加载运行上下文
2. 组装 `RuntimeInput`
3. 调用 `runAgentOsRuntime`
4. 协调 task/run/memory side effects
5. 返回 application-level result

它不负责：

- 领域规则推导
- route request 校验
- bearer auth
- stream 协议包装
- 页面展示文案

## 3. Input Design

该 use case 的输入不应直接使用 `RuntimeInput`。

原因：

- `RuntimeInput` 属于 core 输入契约
- application 层的职责之一就是把业务入口数据组装成 `RuntimeInput`

### 推荐输入

```ts
type RunMessageInteractionInput = {
  agentId: string;
  currentContactId: string;
  message: {
    content: string;
  };
};
```

### 设计原则

输入应保持贴近业务入口，而不是贴近 core 内部结构。

Phase 1 不应引入：

- HTTP body shape
- request id
- route params object
- auth token

如果未来需要再加：

- `channel`
- `metadata`
- `requestId`

也应继续保持 application 语义，而不是 HTTP 语义。

## 4. Output Design

该 use case 的输出不应直接等于 HTTP response，也不建议直接裸返回 `RuntimeOutput`。

### 推荐输出

```ts
type RunMessageInteractionResult = {
  outcome: RunOutcome;
};
```

### 原因

这样可以保留一层 application boundary。

后续如果需要增加：

- warning
- trace id
- adapter hints

不需要反向修改 core。

## 5. Required Ports

该 use case 至少依赖以下 ports。

## 5.1 `RuntimeContextPort`

负责加载一次运行所需的基础上下文。

### 推荐接口

```ts
type RuntimeContextPort = {
  loadAgent(input: { agentId: string }): Promise<AgentSnapshot>;
  loadPersona(input: { agentId: string }): Promise<PersonaSnapshot>;
  loadCurrentContact(input: {
    agentId: string;
    contactId: string;
  }): Promise<CurrentContactSnapshot>;
  loadMemories(input: {
    agentId: string;
    currentContactId: string;
  }): Promise<{
    agentMemories: MemorySnapshot[];
    contactMemories: MemorySnapshot[];
  }>;
  loadToolCapabilities(input: {
    agentId: string;
  }): Promise<ToolCapability[]>;
};
```

## 5.2 `ContactDirectoryPort`

负责联系人目录查询。

### 推荐接口

```ts
type ContactDirectoryPort = {
  findByName(input: {
    agentId: string;
    query: string;
  }): Promise<ResolvedTargetContact[]>;
};
```

## 5.3 `TaskCommandPort`

负责 task 命令写入。

### 推荐接口

```ts
type TaskCommandPort = {
  createTask(input: {
    agentId: string;
    currentContactId: string;
    draft: TaskDraft;
  }): Promise<{ taskId: string }>;
};
```

## 5.4 `RunRecordPort`

负责记录 final run outcome。

### 推荐接口

```ts
type RunRecordPort = {
  record(outcome: RunOutcome): Promise<void>;
};
```

## 5.5 `MemoryCommandPort`

负责写入 memory suggestions。

### 推荐接口

```ts
type MemoryCommandPort = {
  writeSuggestions(suggestions: MemorySuggestion[]): Promise<void>;
};
```

## 6. Dependency Shape

建议 use case 依赖形状如下：

```ts
type RunMessageInteractionDeps = {
  runtimeContext: RuntimeContextPort;
  contactDirectory: ContactDirectoryPort;
  taskCommand: TaskCommandPort;
  runRecord: RunRecordPort;
  memoryCommand: MemoryCommandPort;
};
```

### 说明

这里不建议把所有依赖继续做成松散的 `providers` 大对象。

原因：

- Phase 1 的 `RuntimeProviders` 更适合 core 内部实验
- application 层应使用语义更明确的 ports

## 7. Use Case Flow

`run-message-interaction` 的推荐执行步骤如下：

### Step 1

通过 `RuntimeContextPort` 读取：

- agent
- persona
- currentContact
- memories
- toolCapabilities

### Step 2

将这些上下文与业务输入组装成 `RuntimeInput`。

### Step 3

调用 `runAgentOsRuntime`。

同时将 application ports 适配为 core 所需的 providers：

- `contactDirectory`
- `taskStore`
- `runRecorder`
- `memorySink`

### Step 4

获得 `RunOutcome`。

### Step 5

返回 application result：

- `{ outcome }`

## 8. Mapping Rules

该 use case 应明确包含 mapper 逻辑，但 mapper 只负责转换，不负责判断。

### `runtime-input-mapper`

负责把：

- `AgentSnapshot`
- `PersonaSnapshot`
- `CurrentContactSnapshot`
- memory snapshots
- tool capabilities
- message input

组装为 `RuntimeInput`。

### `runtime-output-mapper`

当前阶段可以很薄，甚至只返回：

- `{ outcome }`

后续如果 application 结果需要增加字段，再单独扩展。

## 9. What This Use Case Must Not Do

### 1. 不做 route 校验

例如：

- bearer auth
- request schema validation
- pagination/query param parsing

这些属于 HTTP adapter。

### 2. 不做 UI 展示组装

例如：

- 聊天消息正文
- 卡片标题
- 中文提示

这些属于 presentation adapter。

### 3. 不做领域规则判断

例如：

- 是否允许引用其他联系人
- clarification vs blocked
- truth state

这些属于 core。

### 4. 不做数据库行映射

如果 use case 直接碰 Drizzle row，就说明 persistence adapter 缺失。

## 10. Recommended File Layout

建议 Phase 2 先建立：

```text
src/lib/agent-os-application/
  ports/
    runtime-context-port.ts
    contact-directory-port.ts
    task-command-port.ts
    run-record-port.ts
    memory-command-port.ts

  mappers/
    runtime-input-mapper.ts
    runtime-output-mapper.ts

  use-cases/
    run-message-interaction.ts
```

## 11. Initial Function Shape

推荐的第一版函数签名：

```ts
async function runMessageInteraction(
  input: RunMessageInteractionInput,
  deps: RunMessageInteractionDeps
): Promise<RunMessageInteractionResult>
```

## Conclusion

`run-message-interaction` 是 `agent-os-application` 的第一个关键 use case。

它的意义在于：

- 把真实业务入口组织成 core 运行
- 把 ports 和 core 解耦组织起来
- 防止 route 层或 persistence 层反向污染 `agent-os-core`

因此，Phase 2 的第一批实现应优先从它开始，而不是先去写具体 HTTP route 或 Drizzle adapter。
