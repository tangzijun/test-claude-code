import { afterAll, afterEach, beforeAll, describe, expect, it, mock } from "bun:test";

let nextResults: Array<{
  taskId: string;
  employeeId: string;
  runId: string | null;
  nextRunAt: string | null;
  status: "active" | "blocked" | "completed";
  executionStatus: "completed" | "failed";
}> = [];
let nextSchedulerError: string | null = null;
const originalCronSecret = process.env.CRON_SECRET;

const executeAndPersistDigitalEmployeeChat = mock(async () => null);
const canCreateDigitalEmployee = mock(async () => ({ allowed: true }));
const createDigitalEmployee = mock(async () => "employee_1");
const executeDueDigitalEmployeeTasks = mock(async () => {
  if (nextSchedulerError) {
    throw new Error(nextSchedulerError);
  }

  return nextResults;
});
const runDigitalEmployeeTaskNow = mock(async () => null);
const createDigitalEmployeeTask = mock(async () => "task_1");
const getDigitalEmployeeDetail = mock(async () => null);
const invalidateDigitalEmployeeMemory = mock(async () => null);
const listDigitalEmployeeMemories = mock(async () => null);
const listDigitalEmployeeTasks = mock(async () => null);
const listDigitalEmployeeRuns = mock(async () => null);
const listVisibleDigitalEmployees = mock(async () => []);
const reactivateDigitalEmployeeMemory = mock(async () => null);
const updateDigitalEmployeeDetail = mock(async () => null);
const updateDigitalEmployeeTaskSchedule = mock(async () => null);
const updateDigitalEmployeeTaskStatus = mock(async () => null);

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

describe("cron digital employee tasks route", () => {
  beforeAll(() => {
    process.env.CRON_SECRET = "test-secret";
  });

  afterEach(() => {
    nextResults = [];
    nextSchedulerError = null;
    executeDueDigitalEmployeeTasks.mockClear();
    process.env.CRON_SECRET = "test-secret";
  });

  it("rejects unauthorized cron calls", async () => {
    const { POST } = await routeModulePromise;
    const response = await POST(
      new Request("http://localhost/api/cron/digital-employees/tasks", {
        method: "POST",
      }) as never
    );

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      error: "Unauthorized",
    });
  });

  it("returns partial success when some task executions fail", async () => {
    nextResults = [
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
    ];

    const { POST } = await routeModulePromise;
    const response = await POST(
      new Request("http://localhost/api/cron/digital-employees/tasks", {
        method: "POST",
        headers: {
          authorization: "Bearer test-secret",
        },
      }) as never
    );
    const body = await response.json();

    expect(response.status).toBe(207);
    expect(body.ok).toBe(true);
    expect(body.completedCount).toBe(1);
    expect(body.failedCount).toBe(1);
    expect(body.hasFailures).toBe(true);
    expect(body.statusCounts).toEqual({
      active: 2,
    });
    expect(body.results).toHaveLength(2);
    expect(executeDueDigitalEmployeeTasks).toHaveBeenCalledTimes(1);
  });

  it("returns ok when all task executions succeed", async () => {
    nextResults = [
      {
        taskId: "task_1",
        employeeId: "employee_1",
        runId: "run_1",
        nextRunAt: null,
        status: "completed",
        executionStatus: "completed",
      },
    ];

    const { POST } = await routeModulePromise;
    const response = await POST(
      new Request("http://localhost/api/cron/digital-employees/tasks", {
        method: "POST",
        headers: {
          authorization: "Bearer test-secret",
        },
      }) as never
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.completedCount).toBe(1);
    expect(body.failedCount).toBe(0);
    expect(body.hasFailures).toBe(false);
    expect(body.statusCounts).toEqual({
      completed: 1,
    });
  });

  it("summarizes blocked task outcomes when failed one-time tasks are recovered as blocked", async () => {
    nextResults = [
      {
        taskId: "task_1",
        employeeId: "employee_1",
        runId: "run_1",
        nextRunAt: null,
        status: "blocked",
        executionStatus: "failed",
      },
    ];

    const { POST } = await routeModulePromise;
    const response = await POST(
      new Request("http://localhost/api/cron/digital-employees/tasks", {
        method: "POST",
        headers: {
          authorization: "Bearer test-secret",
        },
      }) as never
    );
    const body = await response.json();

    expect(response.status).toBe(207);
    expect(body.statusCounts).toEqual({
      blocked: 1,
    });
  });

  it("returns a server error when scheduler execution fails unexpectedly", async () => {
    nextSchedulerError = "database unavailable";
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost/api/cron/digital-employees/tasks", {
        method: "POST",
        headers: {
          authorization: "Bearer test-secret",
        },
      }) as never
    );

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "Internal server error",
    });
  });
});

afterAll(() => {
  process.env.CRON_SECRET = originalCronSecret;
});
