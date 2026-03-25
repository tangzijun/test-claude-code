import { describe, expect, it } from "bun:test";
import {
  buildTaskActionFailureState,
  getAvailableTaskActions,
  getTaskActionErrorMessage,
  getTaskActionSuccessMessage,
  getTaskScheduleSuccessMessage,
} from "@/components/digital-employees/digital-employee-task-actions";

describe("digital employee task action helpers", () => {
  it("exposes recovery actions for blocked tasks", () => {
    expect(getAvailableTaskActions("blocked")).toEqual(["run", "resume", "archive"]);
    expect(getAvailableTaskActions("active")).toEqual(["run", "pause", "archive"]);
  });

  it("returns the correct success message for task lifecycle actions", () => {
    expect(getTaskActionSuccessMessage("pause")).toBe("长期任务已暂停");
    expect(getTaskActionSuccessMessage("resume")).toBe("长期任务已恢复");
    expect(getTaskActionSuccessMessage("archive")).toBe("长期任务已归档");
    expect(getTaskActionSuccessMessage("run")).toBe("长期任务已手动执行");
  });

  it("returns the correct success message for schedule edits", () => {
    expect(getTaskScheduleSuccessMessage("daily@09:00")).toBe(
      "任务调度已更新为 daily@09:00"
    );
  });

  it("returns the correct fallback error message for task lifecycle actions", () => {
    expect(getTaskActionErrorMessage("run")).toBe("长期任务执行失败");
    expect(getTaskActionErrorMessage("pause")).toBe("任务状态更新失败");
  });

  it("builds a failure run link when task actions return a persisted run id", () => {
    expect(
      buildTaskActionFailureState({
        employeeId: "employee_1",
        taskId: "task_1",
        action: "run",
        payload: {
          error: "mail adapter unavailable",
          runId: "run_failed_1",
        },
      })
    ).toEqual({
      message: "mail adapter unavailable",
      failureRunHref:
        "/console/digital-employees/employee_1/runs?view=attention&attentionKind=failed&taskId=task_1&focusRun=run_failed_1",
    });
  });

  it("falls back to the default task action error message without a failed run id", () => {
    expect(
      buildTaskActionFailureState({
        employeeId: "employee_1",
        taskId: "task_1",
        action: "pause",
        payload: null,
      })
    ).toEqual({
      message: "任务状态更新失败",
      failureRunHref: null,
    });
  });
});
