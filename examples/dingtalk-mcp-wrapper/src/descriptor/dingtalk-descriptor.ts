import type { IntegrationDescriptor, IntegrationToolSummary } from "../shared/types";

const GOVERNANCE_TOOLS = [
  "integration.describe",
  "integration.get_setup_schema",
  "integration.get_setup_status",
  "integration.validate_setup",
  "integration.list_tools",
] as const;

const BUSINESS_TOOLS = ["dingtalk.message.send", "dingtalk.report.fetch"] as const;

export function getIntegrationDescriptor(): IntegrationDescriptor {
  return {
    integrationKey: "dingtalk",
    displayName: "钉钉",
    description: "通过托管 wrapper 暴露钉钉消息发送与日报拉取能力。",
    integrationMode: "managed",
    installExperience: "guided",
    businessTools: [...BUSINESS_TOOLS],
    governanceTools: [...GOVERNANCE_TOOLS],
  };
}

export function listIntegrationTools(): IntegrationToolSummary[] {
  return [
    {
      toolKey: "dingtalk.message.send",
      displayName: "发送钉钉消息",
      executionMode: "draft_then_execute",
      kind: "deliver",
      riskLevel: "high",
    },
    {
      toolKey: "dingtalk.report.fetch",
      displayName: "拉取钉钉日报",
      executionMode: "direct",
      kind: "read",
      riskLevel: "medium",
    },
  ];
}
