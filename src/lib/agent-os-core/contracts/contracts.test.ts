import { describe, expect, it } from "bun:test";
import * as contracts from "@/lib/agent-os-core/contracts";

describe("agent-os-core contracts exports", () => {
  it("exports stable runtime code constants", () => {
    expect(contracts.TRUTH_STATE_CODES).toEqual([
      "understood",
      "drafted",
      "created",
      "executed",
      "incomplete",
    ]);
    expect(contracts.RUN_STATUS_CODES).toEqual([
      "completed",
      "awaiting_clarification",
      "blocked",
      "failed",
    ]);
  });

  it("exports stable runtime reason and summary codes", () => {
    expect(contracts.RUNTIME_REASON_CODES.CONVERSATION_UNDERSTOOD).toBe(
      "conversation_understood"
    );
    expect(contracts.RUNTIME_REASON_CODES.TARGET_CONTACT_AMBIGUOUS).toBe(
      "target_contact_ambiguous"
    );
    expect(contracts.EXECUTION_SUMMARY_CODES.TASK_CREATED).toBe("task_created");
  });

  it("provides runtime code guards", () => {
    expect(contracts.isRuntimeReasonCode("conversation_understood")).toBe(true);
    expect(contracts.isRuntimeReasonCode("not_a_reason")).toBe(false);
    expect(contracts.isExecutionSummaryCode("task_created")).toBe(true);
    expect(contracts.isExecutionSummaryCode("not_a_summary")).toBe(false);
  });

  it("exports kernel model port helpers", () => {
    expect(typeof contracts.toResolvedContactModelInputs).toBe("function");
    expect(
      contracts.toResolvedContactModelInputs({
        resolutionStatus: "resolved",
        targets: [{ id: "contact_1", name: "Boss" }],
      })
    ).toEqual([{ id: "contact_1", name: "Boss" }]);
    expect(contracts.toResolvedContactModelInputs()).toBeUndefined();
  });
});
