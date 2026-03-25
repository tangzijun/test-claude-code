import { afterEach, describe, expect, it, mock } from "bun:test";
import { createDigitalEmployeeError } from "@/lib/digital-employees/errors";

let currentUser: { id: string } | null = { id: "user_1" };
let nextDetailError: string | null = null;
let nextDetailFailure: unknown = null;
let nextDetailResult: Record<string, unknown> | null = {
  employee: {
    id: "employee_1",
    name: "销售洞察助理",
  },
  viewer: {
    isAdmin: true,
  },
};
let nextUpdateDetailError: string | null = null;
let nextUpdateDetailFailure: unknown = null;

const getUser = mock(async () => currentUser);
const createDigitalEmployeeTask = mock(async () => "task_1");
const executeAndPersistDigitalEmployeeChat = mock(async () => null);
const executeDueDigitalEmployeeTasks = mock(async () => []);
const getDigitalEmployeeDetail = mock(async () => {
  if (nextDetailFailure) {
    throw nextDetailFailure;
  }

  if (nextDetailError) {
    throw new Error(nextDetailError);
  }

  return nextDetailResult;
});
const invalidateDigitalEmployeeMemory = mock(async () => null);
const listDigitalEmployeeRuns = mock(async () => null);
const listDigitalEmployeeTasks = mock(async () => null);
const reactivateDigitalEmployeeMemory = mock(async () => null);
const runDigitalEmployeeTaskNow = mock(async () => null);
const updateDigitalEmployeeTaskSchedule = mock(async () => null);
const updateDigitalEmployeeTaskStatus = mock(async () => null);
const updateDigitalEmployeeDetail = mock(async () => {
  if (nextUpdateDetailFailure) {
    throw nextUpdateDetailFailure;
  }

  if (nextUpdateDetailError) {
    throw new Error(nextUpdateDetailError);
  }

  return {
    employee: {
      id: "employee_1",
      name: "新的数字员工名称",
    },
    persona: {
      identity: "组织运营观察员",
    },
  };
});

mock.module("@/lib/auth-server", () => ({
  getUser,
}));

mock.module("@/lib/digital-employees/service", () => ({
  createDigitalEmployeeTask,
  executeAndPersistDigitalEmployeeChat,
  executeDueDigitalEmployeeTasks,
  getDigitalEmployeeDetail,
  invalidateDigitalEmployeeMemory,
  listDigitalEmployeeRuns,
  listDigitalEmployeeTasks,
  reactivateDigitalEmployeeMemory,
  runDigitalEmployeeTaskNow,
  updateDigitalEmployeeTaskSchedule,
  updateDigitalEmployeeTaskStatus,
  updateDigitalEmployeeDetail,
}));

const routeModulePromise = import("./route");

describe("digital employee detail route", () => {
  afterEach(() => {
    currentUser = { id: "user_1" };
    nextDetailError = null;
    nextDetailFailure = null;
    nextDetailResult = {
      employee: {
        id: "employee_1",
        name: "销售洞察助理",
      },
      viewer: {
        isAdmin: true,
      },
    };
    nextUpdateDetailError = null;
    nextUpdateDetailFailure = null;
    getUser.mockClear();
    getDigitalEmployeeDetail.mockClear();
    updateDigitalEmployeeDetail.mockClear();
  });

  it("returns unauthorized when no user session exists", async () => {
    currentUser = null;
    const { GET } = await routeModulePromise;

    const response = await GET(new Request("http://localhost") as never, {
      params: Promise.resolve({ id: "employee_1" }),
    });

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      error: "Unauthorized",
    });
  });

  it("returns bad request when no update payload is provided", async () => {
    const { PATCH } = await routeModulePromise;

    const response = await PATCH(
      new Request("http://localhost/api/digital-employees/employee_1", {
        method: "PATCH",
        body: JSON.stringify({}),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "name or personaPatch is required",
    });
    expect(updateDigitalEmployeeDetail).toHaveBeenCalledTimes(0);
  });

  it("returns bad request when the detail update body is invalid JSON", async () => {
    const { PATCH } = await routeModulePromise;

    const response = await PATCH(
      new Request("http://localhost/api/digital-employees/employee_1", {
        method: "PATCH",
        body: "{",
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "name or personaPatch is required",
    });
    expect(updateDigitalEmployeeDetail).toHaveBeenCalledTimes(0);
  });

  it("returns the digital employee detail for the current viewer", async () => {
    const { GET } = await routeModulePromise;

    const response = await GET(new Request("http://localhost") as never, {
      params: Promise.resolve({ id: "employee_1" }),
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      employee: {
        id: "employee_1",
        name: "销售洞察助理",
      },
      viewer: {
        isAdmin: true,
      },
    });
  });

  it("returns a server error when loading the digital employee detail fails", async () => {
    nextDetailError = "database unavailable";
    const { GET } = await routeModulePromise;

    const response = await GET(new Request("http://localhost") as never, {
      params: Promise.resolve({ id: "employee_1" }),
    });

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "database unavailable",
    });
  });

  it("returns forbidden when loading the digital employee detail is blocked", async () => {
    nextDetailError = "Forbidden";
    const { GET } = await routeModulePromise;

    const response = await GET(new Request("http://localhost") as never, {
      params: Promise.resolve({ id: "employee_1" }),
    });

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "Forbidden",
    });
  });

  it("maps typed forbidden detail loads to 403", async () => {
    nextDetailFailure = createDigitalEmployeeError("forbidden", "Forbidden");
    const { GET } = await routeModulePromise;

    const response = await GET(new Request("http://localhost") as never, {
      params: Promise.resolve({ id: "employee_1" }),
    });

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "Forbidden",
    });
  });

  it("normalizes typed missing detail loads to Not found", async () => {
    nextDetailFailure = createDigitalEmployeeError(
      "not_found",
      "Digital employee detail not found"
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

  it("returns not found when the digital employee is not visible", async () => {
    nextDetailResult = null;
    const { GET } = await routeModulePromise;

    const response = await GET(new Request("http://localhost") as never, {
      params: Promise.resolve({ id: "employee_1" }),
    });

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      error: "Not found",
    });
  });

  it("returns the updated detail when persona governance succeeds", async () => {
    const { PATCH } = await routeModulePromise;

    const response = await PATCH(
      new Request("http://localhost/api/digital-employees/employee_1", {
        method: "PATCH",
        body: JSON.stringify({
          name: "新的数字员工名称",
          personaPatch: {
            identity: "组织运营观察员",
          },
        }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      employee: {
        id: "employee_1",
        name: "新的数字员工名称",
      },
      persona: {
        identity: "组织运营观察员",
      },
    });
  });

  it("maps forbidden detail updates to 403", async () => {
    nextUpdateDetailError = "Forbidden";
    const { PATCH } = await routeModulePromise;

    const response = await PATCH(
      new Request("http://localhost/api/digital-employees/employee_1", {
        method: "PATCH",
        body: JSON.stringify({
          personaPatch: {
            identity: "组织运营观察员",
          },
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

  it("maps typed forbidden detail updates to 403", async () => {
    nextUpdateDetailFailure = createDigitalEmployeeError("forbidden", "Forbidden");
    const { PATCH } = await routeModulePromise;

    const response = await PATCH(
      new Request("http://localhost/api/digital-employees/employee_1", {
        method: "PATCH",
        body: JSON.stringify({
          personaPatch: {
            identity: "组织运营观察员",
          },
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

  it("normalizes typed detail permission messages to Forbidden", async () => {
    nextUpdateDetailFailure = createDigitalEmployeeError(
      "forbidden",
      "Digital employee admin permission required"
    );
    const { PATCH } = await routeModulePromise;

    const response = await PATCH(
      new Request("http://localhost/api/digital-employees/employee_1", {
        method: "PATCH",
        body: JSON.stringify({
          personaPatch: {
            identity: "组织运营观察员",
          },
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

  it("returns a server error when detail updates fail unexpectedly", async () => {
    nextUpdateDetailFailure = createDigitalEmployeeError(
      "runtime_execution_failed",
      "database unavailable",
      {
        runId: "run_failed_1",
      }
    );
    const { PATCH } = await routeModulePromise;

    const response = await PATCH(
      new Request("http://localhost/api/digital-employees/employee_1", {
        method: "PATCH",
        body: JSON.stringify({
          personaPatch: {
            identity: "组织运营观察员",
          },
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

  it("maps not found detail updates to 404", async () => {
    nextUpdateDetailError = "Not found";
    const { PATCH } = await routeModulePromise;

    const response = await PATCH(
      new Request("http://localhost/api/digital-employees/employee_1", {
        method: "PATCH",
        body: JSON.stringify({
          personaPatch: {
            identity: "组织运营观察员",
          },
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

  it("maps typed not found detail updates to 404", async () => {
    nextUpdateDetailFailure = createDigitalEmployeeError("not_found", "Not found");
    const { PATCH } = await routeModulePromise;

    const response = await PATCH(
      new Request("http://localhost/api/digital-employees/employee_1", {
        method: "PATCH",
        body: JSON.stringify({
          personaPatch: {
            identity: "组织运营观察员",
          },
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
});
