import { afterEach, describe, expect, it, mock } from "bun:test";
import { createDigitalEmployeeError } from "@/lib/digital-employees/errors";

let currentUser: { id: string } | null = { id: "user_1" };
let nextInvalidateError: string | null = null;
let nextInvalidateFailure: unknown = null;
let nextReactivateError: string | null = null;
let nextReactivateFailure: unknown = null;

const getUser = mock(async () => currentUser);
const canCreateDigitalEmployee = mock(async () => ({ allowed: true }));
const createDigitalEmployee = mock(async () => "employee_1");
const createDigitalEmployeeTask = mock(async () => "task_1");
const executeAndPersistDigitalEmployeeChat = mock(async () => null);
const executeDueDigitalEmployeeTasks = mock(async () => []);
const getDigitalEmployeeDetail = mock(async () => null);
const invalidateDigitalEmployeeMemory = mock(async () => {
  if (nextInvalidateFailure) {
    throw nextInvalidateFailure;
  }

  if (nextInvalidateError) {
    throw new Error(nextInvalidateError);
  }

  return {
    id: "memory_1",
    status: "invalidated",
  };
});
const listDigitalEmployeeRuns = mock(async () => null);
const listDigitalEmployeeTasks = mock(async () => null);
const listVisibleDigitalEmployees = mock(async () => []);
const reactivateDigitalEmployeeMemory = mock(async () => {
  if (nextReactivateFailure) {
    throw nextReactivateFailure;
  }

  if (nextReactivateError) {
    throw new Error(nextReactivateError);
  }

  return {
    id: "memory_1",
    status: "active",
  };
});
const runDigitalEmployeeTaskNow = mock(async () => null);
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
  executeDueDigitalEmployeeTasks,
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

describe("digital employee memories route", () => {
  afterEach(() => {
    currentUser = { id: "user_1" };
    nextInvalidateError = null;
    nextInvalidateFailure = null;
    nextReactivateError = null;
    nextReactivateFailure = null;
    getUser.mockClear();
    invalidateDigitalEmployeeMemory.mockClear();
    reactivateDigitalEmployeeMemory.mockClear();
  });

  it("returns unauthorized when no user session exists", async () => {
    currentUser = null;
    const { PATCH } = await routeModulePromise;

    const response = await PATCH(
      new Request("http://localhost/api/digital-employees/employee_1/memories", {
        method: "PATCH",
        body: JSON.stringify({ memoryId: "memory_1" }),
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

  it("returns bad request when memoryId is missing", async () => {
    const { PATCH } = await routeModulePromise;

    const response = await PATCH(
      new Request("http://localhost/api/digital-employees/employee_1/memories", {
        method: "PATCH",
        body: JSON.stringify({}),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "memoryId is required",
    });
    expect(invalidateDigitalEmployeeMemory).toHaveBeenCalledTimes(0);
    expect(reactivateDigitalEmployeeMemory).toHaveBeenCalledTimes(0);
  });

  it("returns bad request when the memory governance body is invalid JSON", async () => {
    const { PATCH } = await routeModulePromise;

    const response = await PATCH(
      new Request("http://localhost/api/digital-employees/employee_1/memories", {
        method: "PATCH",
        body: "{",
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "memoryId is required",
    });
    expect(invalidateDigitalEmployeeMemory).toHaveBeenCalledTimes(0);
    expect(reactivateDigitalEmployeeMemory).toHaveBeenCalledTimes(0);
  });

  it("returns bad request when the memory governance action is invalid", async () => {
    const { PATCH } = await routeModulePromise;

    const response = await PATCH(
      new Request("http://localhost/api/digital-employees/employee_1/memories", {
        method: "PATCH",
        body: JSON.stringify({ memoryId: "memory_1", action: "delete" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "invalid memory action",
    });
    expect(invalidateDigitalEmployeeMemory).toHaveBeenCalledTimes(0);
    expect(reactivateDigitalEmployeeMemory).toHaveBeenCalledTimes(0);
  });

  it("returns the invalidated memory when governance succeeds", async () => {
    const { PATCH } = await routeModulePromise;

    const response = await PATCH(
      new Request("http://localhost/api/digital-employees/employee_1/memories", {
        method: "PATCH",
        body: JSON.stringify({ memoryId: "memory_1" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      memory: {
        id: "memory_1",
        status: "invalidated",
      },
    });
  });

  it("returns conflict when a memory is already invalidated", async () => {
    nextInvalidateError = "Memory already invalidated";
    const { PATCH } = await routeModulePromise;

    const response = await PATCH(
      new Request("http://localhost/api/digital-employees/employee_1/memories", {
        method: "PATCH",
        body: JSON.stringify({ memoryId: "memory_1" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({
      error: "Memory already invalidated",
    });
  });

  it("returns conflict when a memory invalidation reports the newer message variant", async () => {
    nextInvalidateError = "Memory is already invalidated";
    const { PATCH } = await routeModulePromise;

    const response = await PATCH(
      new Request("http://localhost/api/digital-employees/employee_1/memories", {
        method: "PATCH",
        body: JSON.stringify({ memoryId: "memory_1" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({
      error: "Memory is already invalidated",
    });
  });

  it("returns a server error when memory governance fails unexpectedly", async () => {
    nextInvalidateFailure = createDigitalEmployeeError(
      "runtime_execution_failed",
      "database unavailable",
      {
        runId: "run_failed_1",
      }
    );
    const { PATCH } = await routeModulePromise;

    const response = await PATCH(
      new Request("http://localhost/api/digital-employees/employee_1/memories", {
        method: "PATCH",
        body: JSON.stringify({ memoryId: "memory_1" }),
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

  it("returns forbidden when memory governance is blocked", async () => {
    nextInvalidateError = "Forbidden";
    const { PATCH } = await routeModulePromise;

    const response = await PATCH(
      new Request("http://localhost/api/digital-employees/employee_1/memories", {
        method: "PATCH",
        body: JSON.stringify({ memoryId: "memory_1" }),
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

  it("maps typed forbidden memory governance errors to 403", async () => {
    nextInvalidateFailure = createDigitalEmployeeError("forbidden", "Forbidden");
    const { PATCH } = await routeModulePromise;

    const response = await PATCH(
      new Request("http://localhost/api/digital-employees/employee_1/memories", {
        method: "PATCH",
        body: JSON.stringify({ memoryId: "memory_1" }),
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

  it("normalizes typed memory governance permission messages to Forbidden", async () => {
    nextInvalidateFailure = createDigitalEmployeeError(
      "forbidden",
      "Digital employee memory governance requires admin"
    );
    const { PATCH } = await routeModulePromise;

    const response = await PATCH(
      new Request("http://localhost/api/digital-employees/employee_1/memories", {
        method: "PATCH",
        body: JSON.stringify({ memoryId: "memory_1" }),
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

  it("maps typed missing memories to 404", async () => {
    nextInvalidateFailure = createDigitalEmployeeError("not_found", "Not found");
    const { PATCH } = await routeModulePromise;

    const response = await PATCH(
      new Request("http://localhost/api/digital-employees/employee_1/memories", {
        method: "PATCH",
        body: JSON.stringify({ memoryId: "memory_1" }),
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

  it("normalizes typed missing memory messages to Not found", async () => {
    nextInvalidateFailure = createDigitalEmployeeError(
      "not_found",
      "Digital employee memory target missing"
    );
    const { PATCH } = await routeModulePromise;

    const response = await PATCH(
      new Request("http://localhost/api/digital-employees/employee_1/memories", {
        method: "PATCH",
        body: JSON.stringify({ memoryId: "memory_1" }),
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

  it("returns the reactivated memory when requested", async () => {
    const { PATCH } = await routeModulePromise;

    const response = await PATCH(
      new Request("http://localhost/api/digital-employees/employee_1/memories", {
        method: "PATCH",
        body: JSON.stringify({ memoryId: "memory_1", action: "reactivate" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      memory: {
        id: "memory_1",
        status: "active",
      },
    });
    expect(reactivateDigitalEmployeeMemory).toHaveBeenCalledTimes(1);
  });

  it("returns conflict when a memory is already active", async () => {
    nextReactivateError = "Memory already active";
    const { PATCH } = await routeModulePromise;

    const response = await PATCH(
      new Request("http://localhost/api/digital-employees/employee_1/memories", {
        method: "PATCH",
        body: JSON.stringify({ memoryId: "memory_1", action: "reactivate" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({
      error: "Memory already active",
    });
  });

  it("maps typed memory reactivation conflicts to 409", async () => {
    nextReactivateFailure = createDigitalEmployeeError(
      "memory_already_active",
      "Memory already active"
    );
    const { PATCH } = await routeModulePromise;

    const response = await PATCH(
      new Request("http://localhost/api/digital-employees/employee_1/memories", {
        method: "PATCH",
        body: JSON.stringify({ memoryId: "memory_1", action: "reactivate" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({
      error: "Memory already active",
    });
  });
});
