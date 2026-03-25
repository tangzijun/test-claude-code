import type { ToolPromptContext } from "@/lib/digital-employees/os-types";

export type DigitalEmployeeToolDefinition = {
  toolKey: string;
  integrationKey: string | null;
  category: string;
  providerType: "platform" | "adapter" | "mcp";
  kind: "read" | "write" | "deliver" | "governance";
  sideEffectLevel: "none" | "internal" | "external";
  purpose: string;
  riskLevel: ToolPromptContext["riskLevel"];
  mode: ToolPromptContext["mode"];
  executionMode: "direct" | "draft_then_execute" | "approval_required";
  supportsImmediateExecution: boolean;
  producesRunAudit: boolean;
  whenToUse: string;
  doNotClaim: string;
};

export const PLATFORM_DIGITAL_EMPLOYEE_TOOL_DEFINITIONS = [
  {
    toolKey: "task.create",
    integrationKey: null,
    category: "system_action",
    providerType: "platform",
    kind: "write",
    sideEffectLevel: "internal",
    purpose: "创建长期任务",
    riskLevel: "medium",
    mode: "draft_then_execute",
    executionMode: "draft_then_execute",
    supportsImmediateExecution: true,
    producesRunAudit: true,
    whenToUse: "当管理员要求创建长期任务时",
    doNotClaim: "在系统确认前不要声称任务已创建",
  },
  {
    toolKey: "task.update",
    integrationKey: null,
    category: "system_action",
    providerType: "platform",
    kind: "write",
    sideEffectLevel: "internal",
    purpose: "更新已有长期任务",
    riskLevel: "medium",
    mode: "draft_then_execute",
    executionMode: "draft_then_execute",
    supportsImmediateExecution: true,
    producesRunAudit: true,
    whenToUse: "当管理员要求更新已有长期任务时",
    doNotClaim: "在系统确认前不要声称任务已更新",
  },
  {
    toolKey: "persona.update",
    integrationKey: null,
    category: "system_action",
    providerType: "platform",
    kind: "governance",
    sideEffectLevel: "internal",
    purpose: "更新数字员工 Persona",
    riskLevel: "medium",
    mode: "draft_then_execute",
    executionMode: "draft_then_execute",
    supportsImmediateExecution: true,
    producesRunAudit: true,
    whenToUse: "当管理员要求修改数字员工身份、职责或关注重点时",
    doNotClaim: "在系统确认前不要声称 Persona 已更新",
  },
  {
    toolKey: "email.send",
    integrationKey: null,
    category: "delivery_action",
    providerType: "adapter",
    kind: "deliver",
    sideEffectLevel: "external",
    purpose: "发送邮件",
    riskLevel: "high",
    mode: "draft_then_execute",
    executionMode: "draft_then_execute",
    supportsImmediateExecution: true,
    producesRunAudit: true,
    whenToUse: "需要向明确对象发送报告时",
    doNotClaim: "在系统确认前不要声称邮件已发送",
  },
  {
    toolKey: "task.execute",
    integrationKey: null,
    category: "system_action",
    providerType: "platform",
    kind: "write",
    sideEffectLevel: "internal",
    purpose: "执行长期任务调度运行",
    riskLevel: "medium",
    mode: "write",
    executionMode: "direct",
    supportsImmediateExecution: true,
    producesRunAudit: true,
    whenToUse: "当调度器触发已到期的长期任务时",
    doNotClaim: "在系统确认前不要声称任务已执行完成",
  },
] as const satisfies Array<DigitalEmployeeToolDefinition>;

const REGISTERED_EXTERNAL_DIGITAL_EMPLOYEE_TOOL_DEFINITIONS = new Map<
  string,
  DigitalEmployeeToolDefinition
>();

export function registerDigitalEmployeeExternalToolDefinition(
  definition: DigitalEmployeeToolDefinition
) {
  REGISTERED_EXTERNAL_DIGITAL_EMPLOYEE_TOOL_DEFINITIONS.set(definition.toolKey, definition);
}

export function resetDigitalEmployeeExternalToolDefinitions() {
  REGISTERED_EXTERNAL_DIGITAL_EMPLOYEE_TOOL_DEFINITIONS.clear();
}

export function listDigitalEmployeeToolDefinitions() {
  return [
    ...PLATFORM_DIGITAL_EMPLOYEE_TOOL_DEFINITIONS,
    ...REGISTERED_EXTERNAL_DIGITAL_EMPLOYEE_TOOL_DEFINITIONS.values(),
  ];
}

export function listDigitalEmployeeToolDefinitionsForIntegration(
  integrationKey: string
) {
  return listDigitalEmployeeToolDefinitions().filter(
    (tool) => tool.integrationKey === integrationKey
  );
}

export const DEFAULT_DIGITAL_EMPLOYEE_TOOL_KEYS = [
  "task.create",
  "task.update",
  "persona.update",
  "email.send",
  "task.execute",
] as const;

export function findDigitalEmployeeToolDefinition(toolKey: string) {
  return (
    listDigitalEmployeeToolDefinitions().find((tool) => tool.toolKey === toolKey) ??
    null
  );
}

export function resolveDigitalEmployeeToolPromptContexts(toolKeys: string[]) {
  const contexts: ToolPromptContext[] = [];
  const seen = new Set<string>();

  for (const toolKey of toolKeys) {
    if (seen.has(toolKey)) continue;
    seen.add(toolKey);

    const tool = findDigitalEmployeeToolDefinition(toolKey);
    if (!tool) continue;

    contexts.push({
      name: tool.toolKey,
      purpose: tool.purpose,
      riskLevel: tool.riskLevel,
      mode: tool.mode,
      whenToUse: tool.whenToUse,
      doNotClaim: tool.doNotClaim,
    });
  }

  return contexts;
}
