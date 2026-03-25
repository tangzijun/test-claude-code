import { afterEach, describe, expect, it, mock } from "bun:test";
import {
  executeDigitalEmployeeTool,
  registerDigitalEmployeeAdapterToolExecutor,
  resetDigitalEmployeeAdapterToolExecutors,
} from "@/lib/digital-employees/tools/executor";
import {
  registerDigitalEmployeeExternalToolDefinition,
  resetDigitalEmployeeExternalToolDefinitions,
} from "@/lib/digital-employees/tools/registry";

describe("digital employee tool executor", () => {
  afterEach(() => {
    resetDigitalEmployeeAdapterToolExecutors();
    resetDigitalEmployeeExternalToolDefinitions();
  });

  it("dispatches adapter tools through the registered adapter executor", async () => {
    const executor = mock(async () => ({
      status: "completed" as const,
      summary: "邮件已发送",
      payload: {
        deliveryId: "delivery_1",
      },
    }));

    registerDigitalEmployeeAdapterToolExecutor("email.send", executor);

    await expect(
      executeDigitalEmployeeTool({
        toolKey: "email.send",
        employeeId: "employee_1",
        taskId: "task_1",
        runId: "run_1",
        triggeredBy: "user_1",
        triggeredAt: new Date("2026-03-21T09:30:00.000Z"),
        payload: {
          goal: "每天发送销售洞察",
          targetAudience: ["boss"],
          executionSource: "manual",
        },
      })
    ).resolves.toEqual({
      status: "completed",
      summary: "邮件已发送",
      payload: {
        deliveryId: "delivery_1",
      },
    });

    expect(executor).toHaveBeenCalledTimes(1);
  });

  it("returns blocked for unknown tools", async () => {
    await expect(
      executeDigitalEmployeeTool({
        toolKey: "unknown.tool",
        employeeId: "employee_1",
        taskId: null,
        runId: null,
        triggeredBy: "user_1",
        triggeredAt: new Date("2026-03-21T09:30:00.000Z"),
        payload: {},
      })
    ).resolves.toEqual({
      status: "blocked",
      summary: "Unknown tool",
      payload: null,
    });
  });

  it("fails when an adapter-backed tool has no registered executor", async () => {
    await expect(
      executeDigitalEmployeeTool({
        toolKey: "email.send",
        employeeId: "employee_1",
        taskId: "task_1",
        runId: null,
        triggeredBy: "user_1",
        triggeredAt: new Date("2026-03-21T09:30:00.000Z"),
        payload: {},
      })
    ).rejects.toThrow('digital employee adapter tool executor not configured for "email.send"');
  });

  it("returns blocked when governance marks a tool as draft_only", async () => {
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

    await expect(
      executeDigitalEmployeeTool({
        toolKey: "external.message.send",
        employeeId: "employee_1",
        taskId: null,
        runId: null,
        triggeredBy: "user_1",
        triggeredAt: new Date("2026-03-21T09:30:00.000Z"),
        payload: {},
        governance: {
          status: "draft_only",
          installationId: "install_1",
        },
      })
    ).resolves.toEqual({
      status: "blocked",
      summary: "Tool requires draft approval before execution",
      payload: {
        installationId: "install_1",
      },
    });
  });

  it("returns blocked when governance forbids execution", async () => {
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

    await expect(
      executeDigitalEmployeeTool({
        toolKey: "external.message.send",
        employeeId: "employee_1",
        taskId: null,
        runId: null,
        triggeredBy: "user_1",
        triggeredAt: new Date("2026-03-21T09:30:00.000Z"),
        payload: {},
        governance: {
          status: "forbidden",
          reason: "tool is not enabled for this employee",
        },
      })
    ).resolves.toEqual({
      status: "blocked",
      summary: "tool is not enabled for this employee",
      payload: null,
    });
  });
});
