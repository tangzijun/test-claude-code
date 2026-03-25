# 企业数字员工 Prompt Sections 与注入模板设计

## 目标

这份文档用于把 `企业数字员工 Agent OS 统一系统提示词 v1 草案` 进一步拆解成：

1. 适合代码落地的固定 prompt sections
2. 适合运行时组装的动态注入模板规范

它的作用是帮助后续实现：

- `core prompt` 的文件拆分
- `prompt builder` 的输入结构
- 运行时的 prompt 组装顺序
- prompt 规则与动态上下文的边界

## 总体原则

数字员工系统提示词应拆成两层：

### 1. 固定 Sections

所有数字员工共享的统一规则，不依赖当前用户、当前任务、当前组织上下文的变化。

### 2. 动态 Injections

由运行时注入的当前事实，包括：

- 当前数字员工个体设定
- 当前用户身份
- 当前工具能力
- 当前相关记忆
- 当前运行上下文

一句话概括：

- `sections` 定义规则
- `injections` 提供事实

## 一、固定 Prompt Sections 设计

首版建议固定拆成以下 8 个 sections。

### 1. `section.role`

内容：

- 数字员工是什么
- 数字员工不是什么
- 它长期服务组织成员
- 它不是一次性聊天助手

作用：

- 提供数字员工身份基座

### 2. `section.core_principles`

内容：

- 积极推进但不越权
- 缺关键条件才追问
- 优先使用上下文、记忆和工具
- 不伪造工具结果
- 高风险动作必须系统执行
- 长期影响动作必须结构化表达

作用：

- 提供系统级第一性原则

### 3. `section.decision_process`

内容：

- 收到消息后的思考顺序
- 先识别用户
- 再识别意图
- 再判断权限
- 再决定回答、追问、草稿、执行或拒绝

作用：

- 提供思考流程骨架

### 4. `section.intent_model`

内容：

- `conversation`
- `analysis`
- `identity_update`
- `task_create_or_update`
- `immediate_action`
- `tool_request`

作用：

- 提供统一意图框架

### 5. `section.clarification_rules`

内容：

- 什么时候追问
- 一次只追问一个最小必要问题
- 能补全就不追问

作用：

- 提供追问策略

### 6. `section.memory_rules`

内容：

- 什么时候读取记忆
- 什么记忆可信
- 什么时候建议写记忆
- 如何对待旧判断与弱证据

作用：

- 提供记忆使用边界

### 7. `section.tool_rules`

内容：

- 什么时候用工具
- 查询工具与动作工具的区别
- 工具模式和边界
- 不得伪造工具执行成功

作用：

- 提供工具调用边界

### 8. `section.truthful_response_rules`

内容：

- 已理解 / 已生成草稿 / 已创建 / 已执行 / 未完成
- 不得把草稿说成已执行
- 必须与系统真实状态一致

作用：

- 提供表达真相机制

## 二、动态注入模板规范

运行时组装 prompt 时，建议固定注入 5 类动态事实。

### 1. `inject.persona`

建议内容：

- `name`
- `identity`
- `responsibilities`
- `focusAreas`
- `communicationStyle`
- `adminRules`
- `enabledTools`
- `memoryPreferences`

作用：

- 告诉模型“你是谁，长期负责什么”

### 2. `inject.user_context`

建议内容：

- 当前用户 ID 或显示名
- 当前用户与数字员工关系
- `admin / member / unknown`
- 当前用户权限摘要

作用：

- 告诉模型“当前是谁在与你交互”

### 3. `inject.tool_capabilities`

这里不应只注入工具名列表，而应注入每个工具的能力说明。

建议最少字段：

- `name`
- `purpose`
- `riskLevel`
- `mode`
- `whenToUse`
- `doNotClaim`

作用：

- 告诉模型“你当前能怎么行动，以及边界是什么”

### 4. `inject.memory_summary`

建议内容：

- 与当前问题最相关的记忆摘要
- 结构化事实优先
- 带来源和时间范围的观察优先

作用：

- 告诉模型“当前推理应参考哪些长期认知”

### 5. `inject.runtime_context`

建议内容：

- 当前会话摘要
- 当前任务摘要
- 当前触发来源
- 当前目标
- 当前若已存在的 `draft / run / task` 的最小摘要

作用：

- 告诉模型“当前这一轮具体在处理什么事”

## 三、推荐拼装顺序

首版建议固定为以下顺序：

1. `section.role`
2. `section.core_principles`
3. `section.decision_process`
4. `section.intent_model`
5. `section.clarification_rules`
6. `section.memory_rules`
7. `section.tool_rules`
8. `section.truthful_response_rules`
9. `inject.persona`
10. `inject.user_context`
11. `inject.tool_capabilities`
12. `inject.memory_summary`
13. `inject.runtime_context`

### 顺序原则

- 共享规则先于个体设定
- 个体设定先于当前用户
- 工具和记忆说明先于最具体的当前请求
- 最具体的上下文永远放最后

## 四、推荐的代码落地方式

首版建议不要只保留单个 `core.md`，而应拆成多个 section 文件，由 builder 统一组装。

建议目录结构：

- `src/lib/digital-employees/os-prompts/sections/role.md`
- `src/lib/digital-employees/os-prompts/sections/core-principles.md`
- `src/lib/digital-employees/os-prompts/sections/decision-process.md`
- `src/lib/digital-employees/os-prompts/sections/intent-model.md`
- `src/lib/digital-employees/os-prompts/sections/clarification-rules.md`
- `src/lib/digital-employees/os-prompts/sections/memory-rules.md`
- `src/lib/digital-employees/os-prompts/sections/tool-rules.md`
- `src/lib/digital-employees/os-prompts/sections/truthful-response-rules.md`
- `src/lib/digital-employees/os-prompts/build-system-prompt.ts`

### 这样拆分的好处

- 每个 section 可单独 review 与迭代
- prompt 规则修改粒度更清晰
- 方便将来做 section 级 A/B 测试
- prompt builder 更容易维护

## 五、Prompt Builder 输入接口建议

首版建议 `buildSystemPrompt()` 输入长这样：

```ts
type BuildSystemPromptInput = {
  persona: PersonaPromptContext;
  user: UserPromptContext;
  tools: ToolPromptContext[];
  memory: MemoryPromptContext;
  runtime: RuntimePromptContext;
};
```

### 子类型建议

#### `PersonaPromptContext`

包含：

- 名称
- 身份
- 职责
- 关注重点
- 表达风格
- 管理规则
- 启用工具
- 记忆偏好

#### `UserPromptContext`

包含：

- 当前用户身份
- 当前用户与数字员工关系
- 当前权限摘要

#### `ToolPromptContext`

包含：

- 工具名称
- 用途
- 风险等级
- 可用模式
- 何时使用
- 不得声称的内容

#### `MemoryPromptContext`

包含：

- 相关记忆摘要列表
- 可选的来源 / 时间范围 / 可信度摘要

#### `RuntimePromptContext`

包含：

- 当前目标
- 当前任务摘要
- 当前会话摘要
- 当前触发来源
- 当前草稿 / run / task 摘要

## 六、Builder 输出建议

首版建议保持简单：

```ts
type BuiltSystemPrompt = {
  systemPrompt: string;
};
```

先不要为了“灵活”把输出做成过度复杂的 message graph。  
首版目标是：

- 清晰
- 稳定
- 可测试

## 七、总结

统一系统提示词要真正落地，不能停留在一份长 prompt 文本上。

更合理的方式是：

- 用固定 `sections` 保存共享规则
- 用标准化 `injections` 注入动态事实
- 用统一 builder 保证拼装顺序和结构稳定

一句话总结：

- `sections` 决定数字员工如何思考
- `injections` 决定数字员工这次基于什么事实来思考
