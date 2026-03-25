# Agent OS Core Repo Structure

## 背景

在前置设计中，已经明确：

- `agent-os-core` 是一个独立于 UI、route、auth、db 的领域运行内核
- 核心骨架必须保留 `kernel + runtime` 两层
- `currentContact` 是 runtime 的唯一人物主体
- `targetContact` 属于 runtime 的实体解析结果
- `Agent API Key` 不属于 core
- core 只输出 machine-readable 结果，不输出中文 UI 文案

在这个前提下，如果没有一份清晰的 repo structure 规范，后续实现很容易重新出现以下问题：

- UI / route / auth 语义重新混入 core
- resolver / policy / execution 长成并列的另一个架构中心
- kernel 和 runtime 的职责重新混淆
- contracts 和 persistence / adapter 耦合

因此，需要为 `agent-os-core` 单独定义目录结构规范。

## 设计目标

本设计要明确：

1. `agent-os-core` 的推荐目录结构
2. 每一层目录的职责边界
3. 每一层目录允许出现什么、不允许出现什么
4. Phase 1 应先创建哪些文件
5. 如何避免 repo 结构在实现中重新长歪

本设计不覆盖：

- 具体实现代码
- 数据库存储目录设计
- HTTP route adapter 目录设计
- 页面层目录设计

## 一、总体结构原则

`agent-os-core` 的 repo structure 应遵循以下原则：

### 1. 核心骨架优先

目录结构应首先服务于：

- `contracts`
- `kernel`
- `runtime`

其他目录都应作为支撑模块存在，而不是与主骨架并列竞争架构中心。

### 2. 按职责边界划分，而不是按页面或功能按钮划分

core 不应按以下方式组织：

- chat
- console
- settings
- org
- admin

因为这些都是产品层语义，不属于 core。

### 3. 领域契约优先于实现细节

repo structure 应优先体现：

- 核心对象
- 运行流程
- 规则与解析

而不是优先体现：

- ORM
- route
- UI

### 4. 目录结构要支持纯净重写

因为当前策略是：

- 不基于 `digital-employees` 继续改造
- 直接按新架构重写新的 `agent-os-core`

所以新目录不应与旧目录耦合。

## 二、推荐目录结构

推荐的 Phase 1 目录结构如下：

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

## 三、目录职责定义

## 1. `contracts/`

### 职责

定义 `agent-os-core` 的 machine-readable 领域契约。

包括：

- 核心对象快照
- 状态码
- draft / truth / run 契约
- runtime 输入输出边界

### 允许出现

- `type`
- `interface`
- schema 定义（如后续需要）
- 英文状态码
- 值对象定义

### 不允许出现

- 中文文案
- display label
- route DTO
- HTTP request / response
- stream event
- Drizzle row type
- page props
- API key

### 原则

`contracts/` 是整个 core 最稳定、最不应该频繁受外层系统影响的部分。

## 2. `kernel/`

### 职责

定义认知判断层。

包括：

- 意图判断
- 草稿生成
- 执行后语义补充

### 允许出现

- 面向 `RuntimeInput` 的结构化判断
- draft 生成逻辑
- truth hint 与 memory suggestion 逻辑

### 不允许出现

- 数据库读取
- 联系人真实绑定
- 权限校验
- 工具执行
- route 响应塑形

### 原则

`kernel` 只负责“怎么理解”，不负责“真实世界里能不能做”。

## 3. `runtime/`

### 职责

定义确定性执行主链路。

包括：

- 上下文装载
- 实体解析调用
- 规则校验调用
- 执行编排
- truth 渲染
- outcome 输出

### 允许出现

- runtime orchestration
- 阶段性上下文转换
- 对 `kernel / resolver / policy / execution` 的调用编排

### 不允许出现

- HTTP 协议包装
- SSE 包装
- UI 文案
- route schema
- DB row mapping

### 原则

`runtime` 是 core 的唯一执行主链路中心，但不负责外部协议和展示。

## 4. `policies/`

### 职责

定义 machine-readable 的领域规则。

第一阶段重点包括：

- `contact-access-policy`
- `task-policy`
- `memory-policy`
- `tool-capability-policy`

### 允许出现

- 权限组合判断
- 状态约束判断
- 规则返回结果

### 不允许出现

- 中文拒绝文案
- console viewer 能力模型
- admin/member 页面权限

### 原则

policy 负责给出结构化规则结果，不负责给用户写解释话术。

## 5. `resolvers/`

### 职责

定义运行时实体解析能力。

第一阶段重点：

- `contact-resolver`

### 允许出现

- 联系人匹配
- 唯一命中判断
- 歧义判断
- 必要字段完整性判断

### 不允许出现

- 直接执行任务
- 直接输出 UI 文案
- 直接调用工具

### 原则

resolver 负责“找到对象”，不负责“决定是否允许使用这个对象”。

## 6. `execution/`

### 职责

定义草稿到执行结果的推进能力。

包括：

- draft executor
- tool capability executor

### 允许出现

- 草稿执行器
- capability 调用编排
- execution result 组装

### 不允许出现

- UI 提示文本
- route adapter 逻辑
- 页面级卡片模型

### 原则

`execution/` 是 runtime 的底层执行器，不是新的顶层主架构。

## 四、主骨架与支撑模块的关系

在 repo 结构上，必须明确：

- `contracts`
- `kernel`
- `runtime`

是主骨架。

而：

- `policies`
- `resolvers`
- `execution`

只是支撑模块。

### 重要约束

不允许后续把：

- `policies`
- `resolvers`
- `execution`

做成新的并列架构中心，从而削弱 `kernel + runtime` 的主骨架地位。

## 五、Phase 1 应优先创建的文件

虽然推荐目录较完整，但 Phase 1 不需要一次性填满所有细节。

优先级建议如下。

### 第一批必须先创建

1. `contracts/state-codes.ts`
2. `contracts/runtime-input.ts`
3. `contracts/runtime-output.ts`
4. `kernel/decide-intent.ts`
5. `resolvers/contact-resolver.ts`
6. `policies/contact-access-policy.ts`
7. `runtime/run-agent-os-runtime.ts`
8. `runtime/index.ts`

### 第二批创建

1. 其余 `contracts/*`
2. `kernel/build-draft.ts`
3. `kernel/post-action.ts`
4. `runtime/load-context.ts`
5. `runtime/resolve-contacts.ts`
6. `runtime/enforce-policy.ts`
7. `runtime/execute.ts`
8. `runtime/render-truth.ts`
9. `runtime/emit-outcome.ts`

### 第三批创建

1. `execution/*`
2. `task-policy.ts`
3. `memory-policy.ts`
4. `tool-capability-policy.ts`

## 六、明确禁止放入 core 目录的内容

以下内容即使与 Agent OS 相关，也不应放入 `src/lib/agent-os-core/`：

### 1. UI / 展示内容

- 中文文案
- display labels
- chat card model
- page summary
- empty state copy

### 2. Route / Transport 内容

- HTTP request/response schema
- SSE / stream event model
- bearer token handling
- API key parsing

### 3. Persistence 内容

- Drizzle schema
- repository implementation
- SQL query helpers

### 4. Product Viewer 内容

- admin viewer
- console quick view
- filter params
- page action link

## 七、导入依赖约束

为了避免 repo 结构在实现中再次退化，建议明确导入规则：

### 1. `contracts/`

不能依赖：

- `kernel`
- `runtime`
- `policies`
- `resolvers`
- `execution`

### 2. `kernel/`

只能依赖：

- `contracts`

### 3. `policies/`

只能依赖：

- `contracts`

### 4. `resolvers/`

只能依赖：

- `contracts`

### 5. `execution/`

只能依赖：

- `contracts`

### 6. `runtime/`

可以依赖：

- `contracts`
- `kernel`
- `policies`
- `resolvers`
- `execution`

但不应反向被这些目录依赖。

## 八、实现过程中的结构守则

在编码时必须持续检查以下守则：

### 1. 不把 route 便利逻辑塞进 runtime

如果某段代码是为了适配 HTTP 或 stream，应该放到 adapter，而不是 `runtime/`。

### 2. 不把中文 summary 塞进 contracts 或 truth

`truth` 只应输出 code 和 machine-readable reason，不应输出面向用户的最终文字。

### 3. 不把 resolver 变成执行器

resolver 找对象，policy 判规则，execution 真执行，三者职责不能混。

### 4. 不把 kernel 变成万能 AI service

kernel 不应承担：

- 查库
- 校验权限
- 调用工具

### 5. 不把 runtime 变成 service.ts 式总垃圾桶

如果某个逻辑只是页面适配或展示汇总，不应放入 `runtime/`。

## 九、Phase 1 结束时的结构检查项

Phase 1 完成后，应满足：

- `src/lib/agent-os-core/` 已独立存在
- 没有任何对 `digital-employees` 的依赖
- `contracts + kernel + runtime` 已成骨架
- `contact-resolver + contact-access-policy` 已进入主链路
- repo 中不存在中文协议值
- repo 中不存在 route / auth / db / UI 语义

## 结论

`agent-os-core` 的 repo structure 不应只是文件摆放建议，而应成为架构纪律的一部分：

- `contracts` 定义领域语言
- `kernel` 负责认知判断
- `runtime` 负责确定性执行主链路
- `policies / resolvers / execution` 作为支撑模块存在

只有在目录结构层面就把这些边界定死，后续实现才不会重新长回一个混有 UI、route、auth 和旧产品语义的大型业务目录。
