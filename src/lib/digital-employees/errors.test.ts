import { describe, expect, it } from "bun:test";
import {
  createDigitalEmployeeError,
  wrapDigitalEmployeeExecutionError,
} from "@/lib/digital-employees/errors";

describe("digital employee errors", () => {
  it("wraps execution failures into typed digital employee errors", () => {
    const wrapped = wrapDigitalEmployeeExecutionError(
      "task_execution_failed",
      new Error("mail adapter unavailable"),
      "Unknown task execution error"
    );

    expect(wrapped).toEqual(
      createDigitalEmployeeError(
        "task_execution_failed",
        "mail adapter unavailable"
      )
    );
  });

  it("preserves typed digital employee errors when wrapping execution failures", () => {
    const original = createDigitalEmployeeError(
      "task_execution_failed",
      "mail adapter unavailable"
    );

    expect(
      wrapDigitalEmployeeExecutionError(
        "task_execution_failed",
        original,
        "Unknown task execution error"
      )
    ).toBe(original);
  });

  it("wraps runtime execution failures into typed digital employee errors", () => {
    const wrapped = wrapDigitalEmployeeExecutionError(
      "runtime_execution_failed",
      new Error("llm gateway unavailable"),
      "Digital employee chat execution failed"
    );

    expect(wrapped).toEqual(
      createDigitalEmployeeError(
        "runtime_execution_failed",
        "llm gateway unavailable"
      )
    );
  });

  it("preserves execution error details when wrapping typed failures", () => {
    const original = createDigitalEmployeeError(
      "task_execution_failed",
      "mail adapter unavailable",
      {
        runId: "run_failed_1",
      }
    );

    expect(
      wrapDigitalEmployeeExecutionError(
        "task_execution_failed",
        original,
        "Unknown task execution error"
      )
    ).toBe(original);
    expect(original.details).toEqual({
      runId: "run_failed_1",
    });
  });
});
