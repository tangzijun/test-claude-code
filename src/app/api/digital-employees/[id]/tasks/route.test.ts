import { afterEach, describe, expect, it, mock } from "bun:test";
import { createDigitalEmployeeError } from "@/lib/digital-employees/errors";

let currentUser: { id: string } | null = { id: "user_1" };
let nextListTasksError: string | null = null;
let nextListTasksResult: Record<string, unknown> | null = {
  viewer: { isAdmin: true },
  tasks: [{ id: "task_1" }],
};
let nextCreateTaskError: string | null = null;
let nextCreateTaskFailure: unknown = null;
let nextScheduleUpdateError: string | null = null;
let nextScheduleUpdateFailure: unknown = null;
let nextStatusUpdateError: string | null = null;
let nextStatusUpdateFailure: unknown = null;

const getUser = mock(async () => currentUser);
const canCreateDigitalEmployee = mock(async () => ({ allowed: true }));
const createDigitalEmployee = mock(async () => "employee_1");
const createDigitalEmployeeTask = mock(async () => {
  if (nextCreateTaskFailure) {
    throw nextCreateTaskFailure;
  }

  if (nextCreateTaskError) {
    throw new Error(nextCreateTaskError);
  }

  return "task_1";
});
const executeAndPersistDigitalEmployeeChat = mock(async () => null);
const executeDueDigitalEmployeeTasks = mock(async () => []);
const getDigitalEmployeeDetail = mock(async () => null);
const invalidateDigitalEmployeeMemory = mock(async () => null);
const listDigitalEmployeeMemories = mock(async () => null);
const listDigitalEmployeeRuns = mock(async () => null);
const listDigitalEmployeeTasks = mock(async () => {
  if (nextListTasksError) {
    throw new Error(nextListTasksError);
  }

  return nextListTasksResult;
});
const reactivateDigitalEmployeeMemory = mock(async () => null);
const runDigitalEmployeeTaskNow = mock(async () => null);
const listVisibleDigitalEmployees = mock(async () => []);
const updateDigitalEmployeeDetail = mock(async () => null);
const updateDigitalEmployeeTaskSchedule = mock(async () => {
  if (nextScheduleUpdateFailure) {
    throw nextScheduleUpdateFailure;
  }

  if (nextScheduleUpdateError) {
    throw new Error(nextScheduleUpdateError);
  }

  return {
    id: "task_1",
    scheduleType: "daily",
    scheduleConfig: {
      expression: "daily@10:00",
    },
    nextRunAt: new Date("2026-03-21T10:00:00.000Z"),
  };
});

const updateDigitalEmployeeTaskStatus = mock(async () => {
  if (nextStatusUpdateFailure) {
    throw nextStatusUpdateFailure;
  }

  if (nextStatusUpdateError) {
    throw new Error(nextStatusUpdateError);
  }

  return {
    id: "task_1",
    status: "paused",
  };
});

mock.module("@/lib/auth-server", () => ({
  getUser,
}));

mock.module("@/lib/digital-employees/service", () => ({
  canCreateDigitalEmployee,
  createDigitalEmployee,
  createDigitalEmployeeTask,
  executeAndPersistDigitalEmployeeChat,
  executeDueDigitalEmployeeTasks,
  getDigitalEmployeeDetail,
  invalidateDigitalEmployeeMemory,
  listDigitalEmployeeMemories,
  listDigitalEmployeeRuns,
  listDigitalEmployeeTasks,
  listVisibleDigitalEmployees,
  reactivateDigitalEmployeeMemory,
  runDigitalEmployeeTaskNow,
  updateDigitalEmployeeDetail,
  updateDigitalEmployeeTaskSchedule,
  updateDigitalEmployeeTaskStatus,
}));

const routeModulePromise = import("./route");

describe("digital employee tasks route", () => {
  afterEach(() => {
    currentUser = { id: "user_1" };
    nextListTasksError = null;
    nextListTasksResult = {
      viewer: { isAdmin: true },
      tasks: [{ id: "task_1" }],
    };
    nextCreateTaskError = null;
    nextCreateTaskFailure = null;
    nextScheduleUpdateError = null;
    nextScheduleUpdateFailure = null;
    nextStatusUpdateError = null;
    nextStatusUpdateFailure = null;
    getUser.mockClear();
    createDigitalEmployeeTask.mockClear();
    listDigitalEmployeeTasks.mockClear();
    updateDigitalEmployeeTaskSchedule.mockClear();
    updateDigitalEmployeeTaskStatus.mockClear();
  });

  it("returns the digital employee tasks for the current viewer", async () => {
    const { GET } = await routeModulePromise;

    const response = await GET(new Request("http://localhost") as never, {
      params: Promise.resolve({ id: "employee_1" }),
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      viewer: { isAdmin: true },
      tasks: [{ id: "task_1" }],
    });
    expect(listDigitalEmployeeTasks).toHaveBeenCalledTimes(1);
  });

  it("returns unauthorized when listing tasks without a user session", async () => {
    currentUser = null;
    const { GET } = await routeModulePromise;

    const response = await GET(new Request("http://localhost") as never, {
      params: Promise.resolve({ id: "employee_1" }),
    });

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      error: "Unauthorized",
    });
    expect(listDigitalEmployeeTasks).toHaveBeenCalledTimes(0);
  });

  it("returns 404 when the digital employee tasks are not visible", async () => {
    nextListTasksResult = null;
    const { GET } = await routeModulePromise;

    const response = await GET(new Request("http://localhost") as never, {
      params: Promise.resolve({ id: "employee_1" }),
    });

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      error: "Not found",
    });
  });

  it("returns a server error when listing digital employee tasks fails", async () => {
    nextListTasksError = "database unavailable";
    const { GET } = await routeModulePromise;

    const response = await GET(new Request("http://localhost") as never, {
      params: Promise.resolve({ id: "employee_1" }),
    });

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "database unavailable",
    });
  });

  it("returns forbidden when listing digital employee tasks is blocked", async () => {
    nextListTasksError = "Forbidden";
    const { GET } = await routeModulePromise;

    const response = await GET(new Request("http://localhost") as never, {
      params: Promise.resolve({ id: "employee_1" }),
    });

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "Forbidden",
    });
  });

  it("returns unauthorized when no user session exists", async () => {
    currentUser = null;
    const { PATCH } = await routeModulePromise;

    const response = await PATCH(
      new Request("http://localhost/api/digital-employees/employee_1/tasks", {
        method: "PATCH",
        body: JSON.stringify({ taskId: "task_1", action: "pause" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      error: "Unauthorized",
    });
  });

  it("returns bad request when task governance is missing taskId", async () => {
    const { PATCH } = await routeModulePromise;

    const response = await PATCH(
      new Request("http://localhost/api/digital-employees/employee_1/tasks", {
        method: "PATCH",
        body: JSON.stringify({ action: "pause" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "taskId is required",
    });
    expect(updateDigitalEmployeeTaskSchedule).toHaveBeenCalledTimes(0);
    expect(updateDigitalEmployeeTaskStatus).toHaveBeenCalledTimes(0);
  });

  it("returns bad request when task governance is missing schedule and action", async () => {
    const { PATCH } = await routeModulePromise;

    const response = await PATCH(
      new Request("http://localhost/api/digital-employees/employee_1/tasks", {
        method: "PATCH",
        body: JSON.stringify({ taskId: "task_1" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "schedule or action is required",
    });
    expect(updateDigitalEmployeeTaskSchedule).toHaveBeenCalledTimes(0);
    expect(updateDigitalEmployeeTaskStatus).toHaveBeenCalledTimes(0);
  });

  it("returns bad request when task governance action is invalid", async () => {
    const { PATCH } = await routeModulePromise;

    const response = await PATCH(
      new Request("http://localhost/api/digital-employees/employee_1/tasks", {
        method: "PATCH",
        body: JSON.stringify({ taskId: "task_1", action: "delete" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "invalid task action",
    });
    expect(updateDigitalEmployeeTaskSchedule).toHaveBeenCalledTimes(0);
    expect(updateDigitalEmployeeTaskStatus).toHaveBeenCalledTimes(0);
  });

  it("returns bad request when task creation is missing a goal", async () => {
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost/api/digital-employees/employee_1/tasks", {
        method: "POST",
        body: JSON.stringify({ goal: "   " }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "goal is required",
    });
    expect(createDigitalEmployeeTask).toHaveBeenCalledTimes(0);
  });

  it("returns unauthorized when creating a task without a user session", async () => {
    currentUser = null;
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost/api/digital-employees/employee_1/tasks", {
        method: "POST",
        body: JSON.stringify({ goal: "每天晚上12点给老板发团队洞察报告" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      error: "Unauthorized",
    });
    expect(createDigitalEmployeeTask).toHaveBeenCalledTimes(0);
  });

  it("returns bad request when the task creation body is invalid JSON", async () => {
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost/api/digital-employees/employee_1/tasks", {
        method: "POST",
        body: "{",
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "goal is required",
    });
    expect(createDigitalEmployeeTask).toHaveBeenCalledTimes(0);
  });

  it("creates a task when task creation succeeds", async () => {
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost/api/digital-employees/employee_1/tasks", {
        method: "POST",
        body: JSON.stringify({
          goal: "每天晚上12点给老板发团队洞察报告",
          scheduleType: "daily",
          scheduleConfig: { expression: "daily@00:00" },
          targetAudience: ["boss"],
          deliveryChannel: "email",
          contentScope: ["org_summary"],
          toolRequirements: ["email.send"],
        }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toEqual({
      id: "task_1",
    });
    expect(createDigitalEmployeeTask).toHaveBeenCalledTimes(1);
  });

  it("maps forbidden task creation to 403", async () => {
    nextCreateTaskError = "Forbidden";
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost/api/digital-employees/employee_1/tasks", {
        method: "POST",
        body: JSON.stringify({
          goal: "每天晚上12点给老板发团队洞察报告",
        }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "Forbidden",
    });
  });

  it("maps typed forbidden task creation to 403", async () => {
    nextCreateTaskFailure = createDigitalEmployeeError("forbidden", "Forbidden");
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost/api/digital-employees/employee_1/tasks", {
        method: "POST",
        body: JSON.stringify({
          goal: "每天晚上12点给老板发团队洞察报告",
        }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "Forbidden",
    });
  });

  it("normalizes typed task creation permission messages to Forbidden", async () => {
    nextCreateTaskFailure = createDigitalEmployeeError(
      "forbidden",
      "Digital employee admin permission required"
    );
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost/api/digital-employees/employee_1/tasks", {
        method: "POST",
        body: JSON.stringify({
          goal: "每天晚上12点给老板发团队洞察报告",
        }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "Forbidden",
    });
  });

  it("maps not found task creation targets to 404", async () => {
    nextCreateTaskFailure = createDigitalEmployeeError("not_found", "Not found");
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost/api/digital-employees/employee_1/tasks", {
        method: "POST",
        body: JSON.stringify({
          goal: "每天晚上12点给老板发团队洞察报告",
        }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      error: "Not found",
    });
  });

  it("normalizes typed missing task creation targets to Not found", async () => {
    nextCreateTaskFailure = createDigitalEmployeeError(
      "not_found",
      "Digital employee task target missing"
    );
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost/api/digital-employees/employee_1/tasks", {
        method: "POST",
        body: JSON.stringify({
          goal: "每天晚上12点给老板发团队洞察报告",
        }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      error: "Not found",
    });
  });

  it("returns a server error when task creation fails unexpectedly", async () => {
    nextCreateTaskFailure = createDigitalEmployeeError(
      "runtime_execution_failed",
      "database unavailable",
      {
        runId: "run_failed_1",
      }
    );
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost/api/digital-employees/employee_1/tasks", {
        method: "POST",
        body: JSON.stringify({
          goal: "每天晚上12点给老板发团队洞察报告",
        }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "database unavailable",
      runId: "run_failed_1",
    });
  });

  it("returns the updated task schedule when schedule editing succeeds", async () => {
    const { PATCH } = await routeModulePromise;

    const response = await PATCH(
      new Request("http://localhost/api/digital-employees/employee_1/tasks", {
        method: "PATCH",
        body: JSON.stringify({ taskId: "task_1", schedule: "daily@10:00" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      task: {
        id: "task_1",
        scheduleType: "daily",
        scheduleConfig: {
          expression: "daily@10:00",
        },
      },
    });
    expect(updateDigitalEmployeeTaskSchedule).toHaveBeenCalledTimes(1);
    expect(updateDigitalEmployeeTaskStatus).toHaveBeenCalledTimes(0);
  });

  it("returns 404 when a schedule update target cannot be found", async () => {
    nextScheduleUpdateError = "Not found";
    const { PATCH } = await routeModulePromise;

    const response = await PATCH(
      new Request("http://localhost/api/digital-employees/employee_1/tasks", {
        method: "PATCH",
        body: JSON.stringify({ taskId: "task_1", schedule: "daily@10:00" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      error: "Not found",
    });
  });

  it("normalizes typed missing task governance targets to Not found", async () => {
    nextScheduleUpdateFailure = createDigitalEmployeeError(
      "not_found",
      "Digital employee task target missing"
    );
    const { PATCH } = await routeModulePromise;

    const response = await PATCH(
      new Request("http://localhost/api/digital-employees/employee_1/tasks", {
        method: "PATCH",
        body: JSON.stringify({ taskId: "task_1", schedule: "daily@10:00" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      error: "Not found",
    });
  });

  it("returns 400 when a schedule update expression is invalid", async () => {
    nextScheduleUpdateError = "Invalid task schedule expression";
    const { PATCH } = await routeModulePromise;

    const response = await PATCH(
      new Request("http://localhost/api/digital-employees/employee_1/tasks", {
        method: "PATCH",
        body: JSON.stringify({ taskId: "task_1", schedule: "tomorrow at noon" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "Invalid task schedule expression",
    });
  });

  it("maps typed invalid schedule updates to 400", async () => {
    nextScheduleUpdateFailure = createDigitalEmployeeError(
      "invalid_task_schedule_expression",
      "Invalid task schedule expression"
    );
    const { PATCH } = await routeModulePromise;

    const response = await PATCH(
      new Request("http://localhost/api/digital-employees/employee_1/tasks", {
        method: "PATCH",
        body: JSON.stringify({ taskId: "task_1", schedule: "daily@25:99" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "Invalid task schedule expression",
    });
  });

  it("returns a server error when task governance fails unexpectedly", async () => {
    nextScheduleUpdateFailure = createDigitalEmployeeError(
      "runtime_execution_failed",
      "database unavailable",
      {
        runId: "run_failed_1",
      }
    );
    const { PATCH } = await routeModulePromise;

    const response = await PATCH(
      new Request("http://localhost/api/digital-employees/employee_1/tasks", {
        method: "PATCH",
        body: JSON.stringify({ taskId: "task_1", schedule: "daily@10:00" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "database unavailable",
      runId: "run_failed_1",
    });
  });

  it("normalizes typed task governance permission messages to Forbidden", async () => {
    nextScheduleUpdateFailure = createDigitalEmployeeError(
      "forbidden",
      "Digital employee admin permission required"
    );
    const { PATCH } = await routeModulePromise;

    const response = await PATCH(
      new Request("http://localhost/api/digital-employees/employee_1/tasks", {
        method: "PATCH",
        body: JSON.stringify({ taskId: "task_1", schedule: "daily@10:00" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "Forbidden",
    });
  });

  it("returns 400 when a task action transition is not allowed", async () => {
    nextStatusUpdateError = "Task action is not allowed";
    const { PATCH } = await routeModulePromise;

    const response = await PATCH(
      new Request("http://localhost/api/digital-employees/employee_1/tasks", {
        method: "PATCH",
        body: JSON.stringify({ taskId: "task_1", action: "resume" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "Task action is not allowed",
    });
  });

  it("maps typed task action transition errors to 400", async () => {
    nextStatusUpdateFailure = createDigitalEmployeeError(
      "task_action_not_allowed",
      "Task action is not allowed"
    );
    const { PATCH } = await routeModulePromise;

    const response = await PATCH(
      new Request("http://localhost/api/digital-employees/employee_1/tasks", {
        method: "PATCH",
        body: JSON.stringify({ taskId: "task_1", action: "pause" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "Task action is not allowed",
    });
  });

  it("returns the updated task status when governance actions succeed", async () => {
    const { PATCH } = await routeModulePromise;

    const response = await PATCH(
      new Request("http://localhost/api/digital-employees/employee_1/tasks", {
        method: "PATCH",
        body: JSON.stringify({ taskId: "task_1", action: "pause" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      task: {
        id: "task_1",
        status: "paused",
      },
    });
    expect(updateDigitalEmployeeTaskStatus).toHaveBeenCalledTimes(1);
  });
});
