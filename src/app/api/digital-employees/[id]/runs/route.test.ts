import { afterEach, describe, expect, it, mock } from "bun:test";
import { createDigitalEmployeeError } from "@/lib/digital-employees/errors";

let currentUser: { id: string } | null = { id: "user_1" };
let nextListRunsError: string | null = null;
let nextListRunsFailure: unknown = null;
let nextListRunsResult: Record<string, unknown> | null = {
  viewer: { isAdmin: true },
  runs: [{ id: "run_1" }],
};
let nextRunResult = {
  taskId: "task_1",
  runId: "run_1",
  nextRunAt: new Date("2026-03-21T12:00:00.000Z"),
  lastRunStatus: "completed" as const,
};
let nextRunError: string | null = null;
let nextRunFailure: unknown = null;

const getUser = mock(async () => currentUser);
const canCreateDigitalEmployee = mock(async () => ({ allowed: true }));
const createDigitalEmployee = mock(async () => "employee_1");
const createDigitalEmployeeTask = mock(async () => "task_1");
const executeAndPersistDigitalEmployeeChat = mock(async () => null);
const getDigitalEmployeeDetail = mock(async () => null);
const listDigitalEmployeeRuns = mock(async () => {
  if (nextListRunsFailure) {
    throw nextListRunsFailure;
  }

  if (nextListRunsError) {
    throw new Error(nextListRunsError);
  }

  return nextListRunsResult;
});
const invalidateDigitalEmployeeMemory = mock(async () => null);
const listDigitalEmployeeTasks = mock(async () => null);
const listVisibleDigitalEmployees = mock(async () => []);
const reactivateDigitalEmployeeMemory = mock(async () => null);
const runDigitalEmployeeTaskNow = mock(async () => {
  if (nextRunFailure) {
    throw nextRunFailure;
  }

  if (nextRunError) {
    throw new Error(nextRunError);
  }

  return nextRunResult;
});
const updateDigitalEmployeeDetail = mock(async () => null);
const updateDigitalEmployeeTaskSchedule = mock(async () => null);
const updateDigitalEmployeeTaskStatus = mock(async () => null);

mock.module("@/lib/auth-server", () => ({
  getUser,
}));

mock.module("@/lib/digital-employees/service", () => ({
  canCreateDigitalEmployee,
  createDigitalEmployee,
  createDigitalEmployeeTask,
  executeAndPersistDigitalEmployeeChat,
  executeDueDigitalEmployeeTasks: mock(async () => []),
  getDigitalEmployeeDetail,
  invalidateDigitalEmployeeMemory,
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

describe("digital employee task run route", () => {
  afterEach(() => {
    currentUser = { id: "user_1" };
    nextListRunsError = null;
    nextListRunsFailure = null;
    nextListRunsResult = {
      viewer: { isAdmin: true },
      runs: [{ id: "run_1" }],
    };
    nextRunError = null;
    nextRunFailure = null;
    nextRunResult = {
      taskId: "task_1",
      runId: "run_1",
      nextRunAt: new Date("2026-03-21T12:00:00.000Z"),
      lastRunStatus: "completed",
    };
    getUser.mockClear();
    listDigitalEmployeeRuns.mockClear();
    runDigitalEmployeeTaskNow.mockClear();
  });

  it("returns the digital employee runs for the current viewer", async () => {
    const { GET } = await routeModulePromise;

    const response = await GET(new Request("http://localhost") as never, {
      params: Promise.resolve({ id: "employee_1" }),
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      viewer: { isAdmin: true },
      runs: [{ id: "run_1" }],
    });
    expect(listDigitalEmployeeRuns).toHaveBeenCalledTimes(1);
  });

  it("returns unauthorized when listing runs without a user session", async () => {
    currentUser = null;
    const { GET } = await routeModulePromise;

    const response = await GET(new Request("http://localhost") as never, {
      params: Promise.resolve({ id: "employee_1" }),
    });

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      error: "Unauthorized",
    });
    expect(listDigitalEmployeeRuns).toHaveBeenCalledTimes(0);
  });

  it("returns 404 when the digital employee runs are not visible", async () => {
    nextListRunsResult = null;
    const { GET } = await routeModulePromise;

    const response = await GET(new Request("http://localhost") as never, {
      params: Promise.resolve({ id: "employee_1" }),
    });

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      error: "Not found",
    });
  });

  it("returns a server error when listing digital employee runs fails", async () => {
    nextListRunsError = "database unavailable";
    const { GET } = await routeModulePromise;

    const response = await GET(new Request("http://localhost") as never, {
      params: Promise.resolve({ id: "employee_1" }),
    });

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "database unavailable",
    });
  });

  it("preserves typed run list failure details on 500 responses", async () => {
    nextListRunsFailure = createDigitalEmployeeError(
      "runtime_execution_failed",
      "database unavailable",
      {
        runId: "run_failed_1",
      }
    );
    const { GET } = await routeModulePromise;

    const response = await GET(new Request("http://localhost") as never, {
      params: Promise.resolve({ id: "employee_1" }),
    });

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "database unavailable",
      runId: "run_failed_1",
    });
  });

  it("returns forbidden when listing digital employee runs is blocked", async () => {
    nextListRunsError = "Forbidden";
    const { GET } = await routeModulePromise;

    const response = await GET(new Request("http://localhost") as never, {
      params: Promise.resolve({ id: "employee_1" }),
    });

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "Forbidden",
    });
  });

  it("maps typed forbidden run list errors to 403", async () => {
    nextListRunsFailure = createDigitalEmployeeError("forbidden", "Forbidden");
    const { GET } = await routeModulePromise;

    const response = await GET(new Request("http://localhost") as never, {
      params: Promise.resolve({ id: "employee_1" }),
    });

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "Forbidden",
    });
  });

  it("normalizes typed missing run lists to Not found", async () => {
    nextListRunsFailure = createDigitalEmployeeError(
      "not_found",
      "Digital employee run target missing"
    );
    const { GET } = await routeModulePromise;

    const response = await GET(new Request("http://localhost") as never, {
      params: Promise.resolve({ id: "employee_1" }),
    });

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      error: "Not found",
    });
  });

  it("returns unauthorized when no user session exists", async () => {
    currentUser = null;
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost/api/digital-employees/employee_1/runs", {
        method: "POST",
        body: JSON.stringify({ taskId: "task_1" }),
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

  it("returns bad request when taskId is missing", async () => {
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost/api/digital-employees/employee_1/runs", {
        method: "POST",
        body: JSON.stringify({}),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "taskId is required",
    });
    expect(runDigitalEmployeeTaskNow).toHaveBeenCalledTimes(0);
  });

  it("returns bad request when the manual run body is invalid JSON", async () => {
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost/api/digital-employees/employee_1/runs", {
        method: "POST",
        body: "{",
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "taskId is required",
    });
    expect(runDigitalEmployeeTaskNow).toHaveBeenCalledTimes(0);
  });

  it("returns a server error when manual task execution fails", async () => {
    nextRunError = "mail adapter unavailable";
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost/api/digital-employees/employee_1/runs", {
        method: "POST",
        body: JSON.stringify({ taskId: "task_1" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "mail adapter unavailable",
    });
    expect(runDigitalEmployeeTaskNow).toHaveBeenCalledTimes(1);
  });

  it("maps known manual task execution errors to stable statuses", async () => {
    const { POST } = await routeModulePromise;

    nextRunError = "Forbidden";
    let response = await POST(
      new Request("http://localhost/api/digital-employees/employee_1/runs", {
        method: "POST",
        body: JSON.stringify({ taskId: "task_1" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );
    expect(response.status).toBe(403);

    nextRunError = "Not found";
    response = await POST(
      new Request("http://localhost/api/digital-employees/employee_1/runs", {
        method: "POST",
        body: JSON.stringify({ taskId: "task_1" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );
    expect(response.status).toBe(404);

    nextRunError = "Archived task cannot be run manually";
    response = await POST(
      new Request("http://localhost/api/digital-employees/employee_1/runs", {
        method: "POST",
        body: JSON.stringify({ taskId: "task_1" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );
    expect(response.status).toBe(400);
  });

  it("maps typed manual task execution errors to stable statuses", async () => {
    const { POST } = await routeModulePromise;

    nextRunFailure = createDigitalEmployeeError("forbidden", "Forbidden");
    let response = await POST(
      new Request("http://localhost/api/digital-employees/employee_1/runs", {
        method: "POST",
        body: JSON.stringify({ taskId: "task_1" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );
    expect(response.status).toBe(403);

    nextRunFailure = createDigitalEmployeeError("not_found", "Not found");
    response = await POST(
      new Request("http://localhost/api/digital-employees/employee_1/runs", {
        method: "POST",
        body: JSON.stringify({ taskId: "task_1" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );
    expect(response.status).toBe(404);

    nextRunFailure = createDigitalEmployeeError(
      "not_found",
      "Digital employee task not found"
    );
    response = await POST(
      new Request("http://localhost/api/digital-employees/employee_1/runs", {
        method: "POST",
        body: JSON.stringify({ taskId: "task_1" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );
    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      error: "Not found",
    });

    nextRunFailure = createDigitalEmployeeError(
      "forbidden",
      "Digital employee admin permission required"
    );
    response = await POST(
      new Request("http://localhost/api/digital-employees/employee_1/runs", {
        method: "POST",
        body: JSON.stringify({ taskId: "task_1" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );
    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "Forbidden",
    });

    nextRunFailure = createDigitalEmployeeError(
      "task_archived_manual_run_forbidden",
      "Archived task cannot be run manually"
    );
    response = await POST(
      new Request("http://localhost/api/digital-employees/employee_1/runs", {
        method: "POST",
        body: JSON.stringify({ taskId: "task_1" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );
    expect(response.status).toBe(400);

    nextRunFailure = createDigitalEmployeeError(
      "task_execution_failed",
      "mail adapter unavailable",
      {
        runId: "run_failed_1",
      }
    );
    response = await POST(
      new Request("http://localhost/api/digital-employees/employee_1/runs", {
        method: "POST",
        body: JSON.stringify({ taskId: "task_1" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );
    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "mail adapter unavailable",
      runId: "run_failed_1",
    });
  });

  it("returns created when manual task execution succeeds", async () => {
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost/api/digital-employees/employee_1/runs", {
        method: "POST",
        body: JSON.stringify({ taskId: "task_1" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toMatchObject({
      taskId: "task_1",
      runId: "run_1",
      lastRunStatus: "completed",
    });
  });
});
