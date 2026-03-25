import { describe, expect, it } from "bun:test";
import { createDigitalEmployeeError } from "@/lib/digital-employees/errors";
import {
  buildDigitalEmployeeSchedulerResponse,
  mapDigitalEmployeeChatError,
  mapDigitalEmployeeDetailError,
  mapDigitalEmployeeMemoryGovernanceError,
  mapDigitalEmployeeTaskCreateError,
  mapDigitalEmployeeTaskGovernanceError,
  mapDigitalEmployeeTaskRunError,
} from "@/lib/digital-employees/runtime-route-contracts";

describe("runtime route contracts", () => {
  it("returns partial success when some scheduled tasks fail", () => {
    const now = new Date("2026-03-20T12:00:00.000Z");

    const response = buildDigitalEmployeeSchedulerResponse(
      [
        {
          taskId: "task_1",
          employeeId: "employee_1",
          runId: "run_1",
          nextRunAt: "2026-03-21T12:00:00.000Z",
          status: "active",
          executionStatus: "completed",
        },
        {
          taskId: "task_2",
          employeeId: "employee_1",
          runId: "run_2",
          nextRunAt: "2026-03-21T13:00:00.000Z",
          status: "active",
          executionStatus: "failed",
        },
      ],
      now
    );

    expect(response.status).toBe(207);
    expect(response.body).toEqual({
      ok: true,
      count: 2,
      completedCount: 1,
      failedCount: 1,
      statusCounts: {
        active: 2,
      },
      hasFailures: true,
      results: [
        {
          taskId: "task_1",
          employeeId: "employee_1",
          runId: "run_1",
          nextRunAt: "2026-03-21T12:00:00.000Z",
          status: "active",
          executionStatus: "completed",
        },
        {
          taskId: "task_2",
          employeeId: "employee_1",
          runId: "run_2",
          nextRunAt: "2026-03-21T13:00:00.000Z",
          status: "active",
          executionStatus: "failed",
        },
      ],
      timestamp: "2026-03-20T12:00:00.000Z",
    });
  });

  it("returns 200 when all scheduled tasks complete", () => {
    const response = buildDigitalEmployeeSchedulerResponse(
      [
        {
          taskId: "task_1",
          employeeId: "employee_1",
          runId: "run_1",
          nextRunAt: null,
          status: "completed",
          executionStatus: "completed",
        },
      ],
      new Date("2026-03-20T12:00:00.000Z")
    );

    expect(response.status).toBe(200);
    expect(response.body.hasFailures).toBe(false);
    expect(response.body.statusCounts).toEqual({
      completed: 1,
    });
  });

  it("maps task run errors to stable api responses", () => {
    expect(mapDigitalEmployeeTaskRunError("Forbidden")).toEqual({
      error: "Forbidden",
      status: 403,
    });
    expect(mapDigitalEmployeeTaskRunError("Not found")).toEqual({
      error: "Not found",
      status: 404,
    });
    expect(
      mapDigitalEmployeeTaskRunError(
        createDigitalEmployeeError("not_found", "Digital employee task not found")
      )
    ).toEqual({
      error: "Not found",
      status: 404,
    });
    expect(
      mapDigitalEmployeeTaskRunError("Archived task cannot be run manually")
    ).toEqual({
      error: "Archived task cannot be run manually",
      status: 400,
    });
    expect(mapDigitalEmployeeTaskRunError("Run task failed")).toEqual({
      error: "Run task failed",
      status: 500,
    });
    expect(
      mapDigitalEmployeeTaskRunError(
        createDigitalEmployeeError(
          "forbidden",
          "Digital employee admin permission required"
        )
      )
    ).toEqual({
      error: "Forbidden",
      status: 403,
    });
    expect(
      mapDigitalEmployeeTaskRunError(
        createDigitalEmployeeError(
          "task_archived_manual_run_forbidden",
          "Archived task cannot be run manually"
        )
      )
    ).toEqual({
      error: "Archived task cannot be run manually",
      status: 400,
    });
    expect(
      mapDigitalEmployeeTaskRunError(
        createDigitalEmployeeError(
          "task_execution_failed",
          "mail adapter unavailable"
        )
      )
    ).toEqual({
      error: "mail adapter unavailable",
      status: 500,
    });
  });

  it("maps chat execution errors to stable api responses", () => {
    expect(mapDigitalEmployeeChatError("Not found")).toEqual({
      error: "Not found",
      status: 404,
    });
    expect(mapDigitalEmployeeChatError("Forbidden")).toEqual({
      error: "Forbidden",
      status: 403,
    });
    expect(
      mapDigitalEmployeeChatError("Digital employee admin permission required")
    ).toEqual({
      error: "Forbidden",
      status: 403,
    });
    expect(mapDigitalEmployeeChatError("llm gateway unavailable")).toEqual({
      error: "llm gateway unavailable",
      status: 500,
    });
    expect(
      mapDigitalEmployeeChatError(
        createDigitalEmployeeError(
          "not_found",
          "Digital employee chat target not found"
        )
      )
    ).toEqual({
      error: "Not found",
      status: 404,
    });
    expect(
      mapDigitalEmployeeChatError(
        createDigitalEmployeeError(
          "forbidden",
          "Digital employee admin permission required"
        )
      )
    ).toEqual({
      error: "Forbidden",
      status: 403,
    });
    expect(
      mapDigitalEmployeeChatError(
        createDigitalEmployeeError(
          "runtime_execution_failed",
          "llm gateway unavailable"
        )
      )
    ).toEqual({
      error: "llm gateway unavailable",
      status: 500,
    });
  });

  it("maps detail errors to stable api responses", () => {
    expect(mapDigitalEmployeeDetailError("Forbidden")).toEqual({
      error: "Forbidden",
      status: 403,
    });
    expect(mapDigitalEmployeeDetailError("Not found")).toEqual({
      error: "Not found",
      status: 404,
    });
    expect(mapDigitalEmployeeDetailError("database unavailable")).toEqual({
      error: "database unavailable",
      status: 500,
    });
    expect(
      mapDigitalEmployeeDetailError(
        createDigitalEmployeeError("not_found", "Digital employee detail not found")
      )
    ).toEqual({
      error: "Not found",
      status: 404,
    });
    expect(
      mapDigitalEmployeeDetailError(
        createDigitalEmployeeError(
          "forbidden",
          "Digital employee admin permission required"
        )
      )
    ).toEqual({
      error: "Forbidden",
      status: 403,
    });
  });

  it("maps task create and governance errors to stable api responses", () => {
    expect(mapDigitalEmployeeTaskCreateError("Forbidden")).toEqual({
      error: "Forbidden",
      status: 403,
    });
    expect(mapDigitalEmployeeTaskCreateError("Not found")).toEqual({
      error: "Not found",
      status: 404,
    });
    expect(
      mapDigitalEmployeeTaskCreateError(
        createDigitalEmployeeError("not_found", "Digital employee task target missing")
      )
    ).toEqual({
      error: "Not found",
      status: 404,
    });
    expect(
      mapDigitalEmployeeTaskCreateError(
        createDigitalEmployeeError(
          "forbidden",
          "Digital employee admin permission required"
        )
      )
    ).toEqual({
      error: "Forbidden",
      status: 403,
    });
    expect(
      mapDigitalEmployeeTaskCreateError(
        createDigitalEmployeeError("not_found", "Not found")
      )
    ).toEqual({
      error: "Not found",
      status: 404,
    });
    expect(mapDigitalEmployeeTaskCreateError("db unavailable")).toEqual({
      error: "db unavailable",
      status: 500,
    });
    expect(
      mapDigitalEmployeeTaskCreateError(
        createDigitalEmployeeError(
          "runtime_execution_failed",
          "database unavailable",
          {
            runId: "run_failed_1",
          }
        )
      )
    ).toEqual({
      error: "database unavailable",
      runId: "run_failed_1",
      status: 500,
    });

    expect(mapDigitalEmployeeTaskGovernanceError("Not found")).toEqual({
      error: "Not found",
      status: 404,
    });
    expect(
      mapDigitalEmployeeTaskGovernanceError("Task schedule cannot be edited")
    ).toEqual({
      error: "Task schedule cannot be edited",
      status: 400,
    });
    expect(
      mapDigitalEmployeeTaskGovernanceError("Invalid task schedule expression")
    ).toEqual({
      error: "Invalid task schedule expression",
      status: 400,
    });
    expect(mapDigitalEmployeeTaskGovernanceError("db unavailable")).toEqual({
      error: "db unavailable",
      status: 500,
    });
    expect(
      mapDigitalEmployeeTaskGovernanceError(
        createDigitalEmployeeError("not_found", "Digital employee task target missing")
      )
    ).toEqual({
      error: "Not found",
      status: 404,
    });
    expect(
      mapDigitalEmployeeTaskGovernanceError(
        createDigitalEmployeeError(
          "forbidden",
          "Digital employee admin permission required"
        )
      )
    ).toEqual({
      error: "Forbidden",
      status: 403,
    });
    expect(
      mapDigitalEmployeeTaskGovernanceError(
        createDigitalEmployeeError("task_action_not_allowed", "Task action is not allowed")
      )
    ).toEqual({
      error: "Task action is not allowed",
      status: 400,
    });
    expect(
      mapDigitalEmployeeTaskGovernanceError(
        createDigitalEmployeeError(
          "invalid_task_schedule_expression",
          "Invalid task schedule expression"
        )
      )
    ).toEqual({
      error: "Invalid task schedule expression",
      status: 400,
    });
  });

  it("maps memory governance errors to stable api responses", () => {
    expect(mapDigitalEmployeeMemoryGovernanceError("Forbidden")).toEqual({
      error: "Forbidden",
      status: 403,
    });
    expect(mapDigitalEmployeeMemoryGovernanceError("Not found")).toEqual({
      error: "Not found",
      status: 404,
    });
    expect(
      mapDigitalEmployeeMemoryGovernanceError("Memory already invalidated")
    ).toEqual({
      error: "Memory already invalidated",
      status: 409,
    });
    expect(
      mapDigitalEmployeeMemoryGovernanceError("Memory is already invalidated")
    ).toEqual({
      error: "Memory is already invalidated",
      status: 409,
    });
    expect(
      mapDigitalEmployeeMemoryGovernanceError("Memory already active")
    ).toEqual({
      error: "Memory already active",
      status: 409,
    });
    expect(mapDigitalEmployeeMemoryGovernanceError("db unavailable")).toEqual({
      error: "db unavailable",
      status: 500,
    });
    expect(
      mapDigitalEmployeeMemoryGovernanceError(
        createDigitalEmployeeError("not_found", "Digital employee memory target missing")
      )
    ).toEqual({
      error: "Not found",
      status: 404,
    });
    expect(
      mapDigitalEmployeeMemoryGovernanceError(
        createDigitalEmployeeError(
          "forbidden",
          "Digital employee memory governance requires admin"
        )
      )
    ).toEqual({
      error: "Forbidden",
      status: 403,
    });
    expect(
      mapDigitalEmployeeMemoryGovernanceError(
        createDigitalEmployeeError("not_found", "Not found")
      )
    ).toEqual({
      error: "Not found",
      status: 404,
    });
    expect(
      mapDigitalEmployeeMemoryGovernanceError(
        createDigitalEmployeeError("memory_already_invalidated", "Memory already invalidated")
      )
    ).toEqual({
      error: "Memory already invalidated",
      status: 409,
    });
    expect(
      mapDigitalEmployeeMemoryGovernanceError(
        createDigitalEmployeeError("memory_already_active", "Memory already active")
      )
    ).toEqual({
      error: "Memory already active",
      status: 409,
    });
  });
});
