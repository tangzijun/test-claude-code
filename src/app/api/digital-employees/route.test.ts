import { afterEach, describe, expect, it, mock } from "bun:test";
import { createDigitalEmployeeError } from "@/lib/digital-employees/errors";

let currentUser: { id: string } | null = { id: "user_1" };
let nextCanCreateResult = { allowed: true };
let nextCreateEmployeeError: string | null = null;
let nextCreateEmployeeFailure: unknown = null;
let nextListEmployeesError: string | null = null;
let nextListEmployeesFailure: unknown = null;
let nextVisibleEmployees = [{ id: "employee_1", name: "销售洞察助理" }];

const getUser = mock(async () => currentUser);
const canCreateDigitalEmployee = mock(async () => nextCanCreateResult);
const createDigitalEmployee = mock(async () => {
  if (nextCreateEmployeeFailure) {
    throw nextCreateEmployeeFailure;
  }

  if (nextCreateEmployeeError) {
    throw new Error(nextCreateEmployeeError);
  }

  return "employee_1";
});
const createDigitalEmployeeTask = mock(async () => "task_1");
const executeAndPersistDigitalEmployeeChat = mock(async () => null);
const executeDueDigitalEmployeeTasks = mock(async () => []);
const getDigitalEmployeeDetail = mock(async () => null);
const invalidateDigitalEmployeeMemory = mock(async () => null);
const listDigitalEmployeeRuns = mock(async () => null);
const listDigitalEmployeeTasks = mock(async () => null);
const listVisibleDigitalEmployees = mock(async () => {
  if (nextListEmployeesFailure) {
    throw nextListEmployeesFailure;
  }

  if (nextListEmployeesError) {
    throw new Error(nextListEmployeesError);
  }

  return nextVisibleEmployees;
});
const reactivateDigitalEmployeeMemory = mock(async () => null);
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

describe("digital employees collection route", () => {
  afterEach(() => {
    currentUser = { id: "user_1" };
    nextCanCreateResult = { allowed: true };
    nextCreateEmployeeError = null;
    nextCreateEmployeeFailure = null;
    nextListEmployeesError = null;
    nextListEmployeesFailure = null;
    nextVisibleEmployees = [{ id: "employee_1", name: "销售洞察助理" }];
    getUser.mockClear();
    canCreateDigitalEmployee.mockClear();
    createDigitalEmployee.mockClear();
    listVisibleDigitalEmployees.mockClear();
  });

  it("returns unauthorized when no user session exists", async () => {
    currentUser = null;
    const { GET } = await routeModulePromise;

    const response = await GET();

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      error: "Unauthorized",
    });
  });

  it("returns the visible digital employees for the current user", async () => {
    const { GET } = await routeModulePromise;

    const response = await GET();

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      list: [{ id: "employee_1", name: "销售洞察助理" }],
    });
  });

  it("returns a server error when listing digital employees fails", async () => {
    nextListEmployeesError = "database unavailable";
    const { GET } = await routeModulePromise;

    const response = await GET();

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "database unavailable",
    });
  });

  it("returns forbidden when listing digital employees is blocked", async () => {
    nextListEmployeesError = "Forbidden";
    const { GET } = await routeModulePromise;

    const response = await GET();

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "Forbidden",
    });
  });

  it("maps typed forbidden list errors to 403", async () => {
    nextListEmployeesFailure = createDigitalEmployeeError("forbidden", "Forbidden");
    const { GET } = await routeModulePromise;

    const response = await GET();

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "Forbidden",
    });
  });

  it("normalizes typed list permission messages to Forbidden", async () => {
    nextListEmployeesFailure = createDigitalEmployeeError(
      "forbidden",
      "Digital employee list requires admin"
    );
    const { GET } = await routeModulePromise;

    const response = await GET();

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "Forbidden",
    });
  });

  it("returns forbidden when the current user cannot create digital employees", async () => {
    nextCanCreateResult = { allowed: false };
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost/api/digital-employees", {
        method: "POST",
        body: JSON.stringify({ name: "新的数字员工" }),
      })
    );

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "Forbidden",
    });
  });

  it("returns unauthorized when creating without a user session", async () => {
    currentUser = null;
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost/api/digital-employees", {
        method: "POST",
        body: JSON.stringify({ name: "新的数字员工" }),
      })
    );

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      error: "Unauthorized",
    });
    expect(canCreateDigitalEmployee).toHaveBeenCalledTimes(0);
    expect(createDigitalEmployee).toHaveBeenCalledTimes(0);
  });

  it("returns bad request when the name is missing", async () => {
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost/api/digital-employees", {
        method: "POST",
        body: JSON.stringify({ name: "   " }),
      })
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "name is required",
    });
  });

  it("returns bad request when the create body is invalid JSON", async () => {
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost/api/digital-employees", {
        method: "POST",
        body: "{",
      })
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "name is required",
    });
  });

  it("creates a digital employee when the current user is allowed", async () => {
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost/api/digital-employees", {
        method: "POST",
        body: JSON.stringify({ name: "新的数字员工" }),
      })
    );

    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toEqual({
      id: "employee_1",
    });
    expect(createDigitalEmployee).toHaveBeenCalledTimes(1);
  });

  it("returns a server error when digital employee creation fails unexpectedly", async () => {
    nextCreateEmployeeError = "database unavailable";
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost/api/digital-employees", {
        method: "POST",
        body: JSON.stringify({ name: "新的数字员工" }),
      })
    );

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "database unavailable",
    });
  });

  it("preserves typed failed create details on 500 responses", async () => {
    nextCreateEmployeeFailure = createDigitalEmployeeError(
      "runtime_execution_failed",
      "database unavailable",
      {
        runId: "run_failed_1",
      }
    );
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost/api/digital-employees", {
        method: "POST",
        body: JSON.stringify({ name: "新的数字员工" }),
      })
    );

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "database unavailable",
      runId: "run_failed_1",
    });
  });

  it("returns forbidden when digital employee creation is rejected by the service", async () => {
    nextCreateEmployeeError = "Forbidden";
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost/api/digital-employees", {
        method: "POST",
        body: JSON.stringify({ name: "新的数字员工" }),
      })
    );

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "Forbidden",
    });
  });

  it("maps typed forbidden creation errors without downgrading them to strings", async () => {
    nextCreateEmployeeFailure = createDigitalEmployeeError("forbidden", "Forbidden");
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost/api/digital-employees", {
        method: "POST",
        body: JSON.stringify({ name: "新的数字员工" }),
      })
    );

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "Forbidden",
    });
  });

  it("normalizes typed creation permission messages to Forbidden", async () => {
    nextCreateEmployeeFailure = createDigitalEmployeeError(
      "forbidden",
      "Digital employee admin permission required"
    );
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost/api/digital-employees", {
        method: "POST",
        body: JSON.stringify({ name: "新的数字员工" }),
      })
    );

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "Forbidden",
    });
  });
});
