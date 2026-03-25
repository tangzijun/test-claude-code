import { describe, expect, it, mock } from "bun:test";
import { logDigitalEmployeeRuntimeError } from "@/lib/digital-employees/runtime-observability";

describe("digital employee runtime observability", () => {
  it("logs a stable structured payload for runtime failures", () => {
    const logger = mock(() => {});
    const error = new Error("llm gateway unavailable");

    logDigitalEmployeeRuntimeError({
      logger,
      logContext: "chat execution failure for employee_1",
      employeeId: "employee_1",
      runId: "run_failed_1",
      triggerType: "conversation_run",
      errorCode: "runtime_execution_failed",
      errorMessage: "llm gateway unavailable",
      error,
    });

    expect(logger).toHaveBeenCalledTimes(1);
    expect(logger.mock.calls[0]?.[0]).toBe(
      "[digital-employees] chat execution failure for employee_1:"
    );
    expect(logger.mock.calls[0]?.[1]).toEqual({
      employeeId: "employee_1",
      runId: "run_failed_1",
      triggerType: "conversation_run",
      errorCode: "runtime_execution_failed",
      errorMessage: "llm gateway unavailable",
    });
    expect(logger.mock.calls[0]?.[2]).toBe(error);
  });

  it("omits empty observability fields from the log payload", () => {
    const logger = mock(() => {});

    logDigitalEmployeeRuntimeError({
      logger,
      logContext: "detail governance failure for employee_1",
      employeeId: "employee_1",
      runId: null,
      taskId: null,
      memoryId: undefined,
      triggerType: "event_run",
      errorCode: "runtime_execution_failed",
      errorMessage: "write failed",
      error: new Error("write failed"),
    });

    expect(logger.mock.calls[0]?.[1]).toEqual({
      employeeId: "employee_1",
      triggerType: "event_run",
      errorCode: "runtime_execution_failed",
      errorMessage: "write failed",
    });
  });
});
