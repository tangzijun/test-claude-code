import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import {
  findDigitalEmployeeToolDefinition,
  listDigitalEmployeeToolDefinitions,
  listDigitalEmployeeToolDefinitionsForIntegration,
  registerDigitalEmployeeExternalToolDefinition,
  resetDigitalEmployeeExternalToolDefinitions,
  resolveDigitalEmployeeToolPromptContexts,
} from "@/lib/digital-employees/tools/registry";

describe("digital employee tool registry", () => {
  beforeEach(() => {
    resetDigitalEmployeeExternalToolDefinitions();
  });

  afterEach(() => {
    resetDigitalEmployeeExternalToolDefinitions();
  });

  it("exposes the default platform tool definitions", () => {
    expect(
      listDigitalEmployeeToolDefinitions().map((tool) => tool.toolKey)
    ).toEqual([
      "task.create",
      "task.update",
      "persona.update",
      "email.send",
      "task.execute",
    ]);
  });

  it("supports external tool registration without baking vendor names into core", () => {
    registerDigitalEmployeeExternalToolDefinition({
      toolKey: "external.message.send",
      integrationKey: "external_messaging",
      category: "delivery_action",
      providerType: "mcp",
      kind: "deliver",
      sideEffectLevel: "external",
      purpose: "发送外部消息",
      riskLevel: "high",
      mode: "draft_then_execute",
      executionMode: "draft_then_execute",
      supportsImmediateExecution: true,
      producesRunAudit: true,
      whenToUse: "需要向明确对象发送外部通知时",
      doNotClaim: "在系统确认前不要声称外部消息已发送",
    });

    expect(findDigitalEmployeeToolDefinition("external.message.send")).toMatchObject({
      integrationKey: "external_messaging",
      providerType: "mcp",
      kind: "deliver",
    });
  });

  it("finds a tool definition by key", () => {
    expect(findDigitalEmployeeToolDefinition("email.send")).toMatchObject({
      riskLevel: "high",
      providerType: "adapter",
      kind: "deliver",
      sideEffectLevel: "external",
      executionMode: "draft_then_execute",
      supportsImmediateExecution: true,
      producesRunAudit: true,
    });
    expect(findDigitalEmployeeToolDefinition("task.create")).toMatchObject({
      providerType: "platform",
      integrationKey: null,
      kind: "write",
      sideEffectLevel: "internal",
    });
    expect(findDigitalEmployeeToolDefinition("unknown.tool")).toBeNull();
  });

  it("lists external tools under the same integration key", () => {
    registerDigitalEmployeeExternalToolDefinition({
      toolKey: "external.message.send",
      integrationKey: "external_messaging",
      category: "delivery_action",
      providerType: "mcp",
      kind: "deliver",
      sideEffectLevel: "external",
      purpose: "发送外部消息",
      riskLevel: "high",
      mode: "draft_then_execute",
      executionMode: "draft_then_execute",
      supportsImmediateExecution: true,
      producesRunAudit: true,
      whenToUse: "需要向明确对象发送外部通知时",
      doNotClaim: "在系统确认前不要声称外部消息已发送",
    });
    registerDigitalEmployeeExternalToolDefinition({
      toolKey: "external.report.fetch",
      integrationKey: "external_messaging",
      category: "report_action",
      providerType: "mcp",
      kind: "read",
      sideEffectLevel: "none",
      purpose: "拉取外部报告",
      riskLevel: "low",
      mode: "read",
      executionMode: "direct",
      supportsImmediateExecution: true,
      producesRunAudit: true,
      whenToUse: "需要拉取组织外部日报时",
      doNotClaim: "不要把查询结果说成已经发送通知",
    });

    expect(
      listDigitalEmployeeToolDefinitionsForIntegration("external_messaging").map(
        (tool) => tool.toolKey
      )
    ).toEqual(["external.message.send", "external.report.fetch"]);
  });

  it("builds prompt contexts from tool keys and removes unknown entries", () => {
    expect(
      resolveDigitalEmployeeToolPromptContexts([
        "task.create",
        "email.send",
        "unknown.tool",
        "email.send",
      ])
    ).toEqual([
      {
        name: "task.create",
        purpose: "创建长期任务",
        riskLevel: "medium",
        mode: "draft_then_execute",
        whenToUse: "当管理员要求创建长期任务时",
        doNotClaim: "在系统确认前不要声称任务已创建",
      },
      {
        name: "email.send",
        purpose: "发送邮件",
        riskLevel: "high",
        mode: "draft_then_execute",
        whenToUse: "需要向明确对象发送报告时",
        doNotClaim: "在系统确认前不要声称邮件已发送",
      },
    ]);
  });
});
