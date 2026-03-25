import { describe, expect, it } from "bun:test";
import {
  formatDigitalEmployeeExecutionSourceLabel,
  formatDigitalEmployeeMemorySourceLabel,
} from "@/lib/digital-employees/display-labels";

describe("digital employee display labels", () => {
  it("formats memory source labels for known source types", () => {
    expect(formatDigitalEmployeeMemorySourceLabel("runtime_recommendation")).toBe(
      "运行时推荐"
    );
    expect(formatDigitalEmployeeMemorySourceLabel("manual_governance")).toBe(
      "页面治理"
    );
    expect(formatDigitalEmployeeMemorySourceLabel("custom_source")).toBe(
      "custom_source"
    );
  });

  it("formats execution source labels across runtime and audit variants", () => {
    expect(formatDigitalEmployeeExecutionSourceLabel("event_run")).toBe("手动触发");
    expect(formatDigitalEmployeeExecutionSourceLabel("manual")).toBe("手动触发");
    expect(formatDigitalEmployeeExecutionSourceLabel("conversation_run")).toBe(
      "对话触发"
    );
    expect(formatDigitalEmployeeExecutionSourceLabel("conversation")).toBe(
      "对话触发"
    );
    expect(formatDigitalEmployeeExecutionSourceLabel("task_run")).toBe("调度触发");
    expect(formatDigitalEmployeeExecutionSourceLabel(null)).toBe("调度触发");
    expect(formatDigitalEmployeeExecutionSourceLabel("manual_governance")).toBe(
      "页面治理"
    );
    expect(formatDigitalEmployeeExecutionSourceLabel("custom_source")).toBe(
      "custom_source"
    );
  });
});
