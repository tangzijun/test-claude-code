import { describe, expect, it } from "bun:test";
import {
  buildPersonaEditorFailureState,
  parseLineListInput,
} from "@/components/digital-employees/persona-editor";

describe("digital employee persona editor helpers", () => {
  it("parses line-based input into trimmed string arrays", () => {
    expect(parseLineListInput(" 持续观察组织状态 \n\n 输出阶段洞察 \n")).toEqual([
      "持续观察组织状态",
      "输出阶段洞察",
    ]);
  });

  it("supports comma-delimited fallback content", () => {
    expect(parseLineListInput("组织趋势, 团队执行质量, 风险跟踪")).toEqual([
      "组织趋势",
      "团队执行质量",
      "风险跟踪",
    ]);
  });

  it("builds a failed run link when persona governance returns a persisted run id", () => {
    expect(
      buildPersonaEditorFailureState({
        employeeId: "employee_1",
        payload: {
          error: "database unavailable",
          runId: "run_failed_1",
        },
      })
    ).toEqual({
      message: "database unavailable",
      failureRunHref:
        "/console/digital-employees/employee_1/runs?view=attention&attentionKind=failed&focusRun=run_failed_1",
    });
  });
});
