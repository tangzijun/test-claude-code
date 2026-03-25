# 企业数字员工架构图集

## 目标

这份文档用于沉淀 `企业数字员工 Agent OS vNext` 的核心架构图，服务于：

- 开发实施
- 模块拆分
- 团队统一理解

它不是产品展示图，而是面向落地实现的架构图集。

本图集聚焦三张互补图：

1. 系统分层总图
2. 运行时序图
3. 核心对象关系图

---

## 一、系统分层总图

这张图的目标是说明：

- 请求如何从入口进入 Runtime
- Runtime 如何依赖 Kernel 做判断
- Runtime 如何依赖 Infra 与 Data 完成真实执行

```mermaid
flowchart TB
    U["Users"]
    A["Admins"]
    E["External Triggers\nCron / Webhook / Worker"]

    subgraph L1["Client & Entry"]
      WEB["Web App / Console"]
      API["Next.js API / BFF"]
    end

    subgraph L2["Product Layer"]
      DIR["Digital Employee Directory"]
      CHAT["Digital Employee Chat"]
      TASKUI["Task Governance"]
      RUNUI["Run & Audit Views"]
      DETAIL["Persona / Detail View"]
    end

    subgraph L3["Digital Employee Runtime"]
      IR["Input Router"]
      CL["Context Loader"]
      PG["Policy Guard"]
      DB["Draft Builder"]
      EX["Executor"]
      TR["Truth Renderer"]
      RR["Run Recorder"]
    end

    subgraph L4["Agent OS Kernel"]
      PB["Prompt Builder"]
      K1["Phase 1\nIntent Decision"]
      K2["Phase 2\nAction Draft"]
      K3["Phase 3\nPost-Action Reasoning"]
      PR["Policies / Protocols"]
    end

    subgraph L5["Infra & Data"]
      DBX["MySQL"]
      LLM["LLM Adapter\n(Vercel AI SDK)"]
      SCH["Scheduler"]
      MAIL["Mail / Delivery Adapters"]
      AUD["Audit / Logging"]
    end

    U --> WEB
    A --> WEB
    E --> API
    WEB --> API

    API --> DIR
    API --> CHAT
    API --> TASKUI
    API --> RUNUI
    API --> DETAIL

    DIR --> IR
    CHAT --> IR
    TASKUI --> IR
    RUNUI --> IR
    DETAIL --> IR

    IR --> CL
    CL --> PG
    PG --> DB
    DB --> EX
    EX --> TR
    EX --> RR

    CL --> PB
    PB --> K1
    PG --> K2
    EX --> K3
    PR --> K1
    PR --> K2
    PR --> K3
    LLM --> K1
    LLM --> K2
    LLM --> K3

    CL --> DBX
    EX --> DBX
    RR --> DBX
    K3 --> DBX

    EX --> MAIL
    SCH --> IR
    RR --> AUD

    TR --> API
```

### 读图重点

- Product Layer 不直接调用 Kernel
- Product Layer 不直接调用 Tool adapters
- Kernel 不直接落库
- Kernel 不直接执行工具
- Runtime 是唯一的执行中枢

---

## 二、运行时序图

这张图的目标是说明：

- 一次典型请求如何流过 Kernel 与 Runtime
- Kernel 与 Runtime 的职责边界
- 为什么系统要采用“先判断，再草稿，再执行，再表达”的结构

示例场景：

- 管理员通过对话创建一个长期任务

```mermaid
sequenceDiagram
    participant User as Admin User
    participant Chat as Product Chat
    participant Runtime as Runtime
    participant Context as Context Loader
    participant K1 as Kernel Phase 1
    participant Guard as Policy Guard
    participant K2 as Kernel Phase 2
    participant Exec as Executor
    participant TaskStore as Task Store
    participant Recorder as Run Recorder
    participant Truth as Truth Renderer

    User->>Chat: "每天晚上12点给老板发团队洞察报告"
    Chat->>Runtime: RuntimeRequest(message, employeeId, userContext)

    Runtime->>Context: load persona / tools / memory / user role
    Context-->>Runtime: ExecutionContext

    Runtime->>K1: decideIntent(context, message)
    K1-->>Runtime: IntentDecision(task_create_or_update)

    Runtime->>Guard: authorize(intent, userContext, employeeScope)
    Guard-->>Runtime: allowed

    Runtime->>K2: draftAction(context, message, intent)
    K2-->>Runtime: TaskDelegationDraft(readyToExecute=true)

    Runtime->>Exec: createTask(draft)
    Exec->>TaskStore: persist task
    TaskStore-->>Exec: taskId
    Exec-->>Runtime: ToolExecutionResult(status=success, effectType=state_changed)

    Runtime->>Recorder: record run + audit
    Recorder-->>Runtime: recorded

    Runtime->>Truth: render truth state from execution result
    Truth-->>Runtime: 已创建

    Runtime-->>Chat: response + truth state + task summary
    Chat-->>User: "已创建：从今晚起每天00:00向老板发送团队洞察报告。"
```

### 读图重点

- `Kernel Phase 1` 只做意图判断
- `Policy Guard` 才是越权防线
- `Kernel Phase 2` 只产出草稿
- `Executor` 才真正创建系统对象
- `Truth Renderer` 决定对用户的可信表达

---

## 三、核心对象关系图

这张图的目标是说明：

- `DigitalEmployee / Persona / Task / Run / Memory / Tool` 之间的概念关系
- 为什么 `Task` 和 `Run` 不能混为一体
- 为什么 `Tool` 需要拆成 `ToolDefinition / ToolCapability / ToolInvocation`

```mermaid
flowchart LR
    DE["DigitalEmployee"]
    P["Persona"]
    T["Task"]
    R["Run"]
    M["Memory"]
    TD["ToolDefinition"]
    TC["ToolCapability"]
    TI["ToolInvocation"]

    DE -->|"has current"| P
    DE -->|"owns many"| T
    DE -->|"produces many"| R
    DE -->|"reads from"| M
    DE -->|"is granted"| TC

    P -->|"defines responsibilities,\nstyle, rules"| DE
    P -->|"constrains"| TC
    P -->|"influences reasoning & expression"| R

    T -->|"triggers"| R
    R -->|"may belong to"| T

    R -->|"reads"| M
    R -->|"may write back"| M

    TC -->|"grants use of"| TD
    R -->|"creates many"| TI
    TI -->|"invokes"| TD

    T -->|"declares required tools"| TD
```

### 读图重点

- `DigitalEmployee` 是产品层主角
- `Persona` 定义岗位画像
- `Task` 是长期委派对象
- `Run` 是一次具体运行实例
- `ToolDefinition` 是平台能力
- `ToolCapability` 是岗位授权
- `ToolInvocation` 是运行痕迹

---

## 四、使用建议

### 什么时候看总图

适合：

- 新成员理解整体架构
- 讨论 Product / Runtime / Kernel / Infra 边界

### 什么时候看运行图

适合：

- 讨论一次请求如何流转
- 讨论 Kernel 与 Runtime 契约
- 讨论 truth state 与执行边界

### 什么时候看对象图

适合：

- 讨论领域建模
- 讨论表设计前的对象关系
- 讨论 Task / Run / Tool / Memory 的责任划分

---

## 五、结论

这三张图并不是三种重复表达，而是分别服务于：

- 分层理解
- 执行链路理解
- 对象关系理解

合在一起，构成了 `企业数字员工 Agent OS vNext` 的开发实施架构图集。
