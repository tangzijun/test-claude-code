import { describe, expect, it } from "bun:test";
import type { ToolPromptContext } from "@/lib/digital-employees/os-types";
import { buildDigitalEmployeeToolBadges } from "@/components/digital-employees/digital-employee-tool-list";

const sampleTool: ToolPromptContext = {
  name: "email.send",
  purpose: "发送邮件",
  riskLevel: "high",
  mode: "draft_then_execute",
  whenToUse: "需要向明确对象发送报告时",
  doNotClaim: "在系统确认前不要声称邮件已发送",
};

describe("digital employee tool list helpers", () => {
  it("builds readable metadata badges for tool capabilities", () => {
    expect(buildDigitalEmployeeToolBadges(sampleTool)).toEqual([
      { label: "high risk", tone: "warning" },
      { label: "draft_then_execute", tone: "neutral" },
    ]);
  });
});
