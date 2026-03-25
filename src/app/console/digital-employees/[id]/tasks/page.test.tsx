import { afterEach, describe, expect, it, mock } from "bun:test";

let currentUser: { id: string } | null = { id: "user_1" };
let nextResult:
  | {
      viewer: { isAdmin: boolean };
      tasks: unknown[];
    }
  | null = {
  viewer: { isAdmin: true },
  tasks: [],
};

const getUser = mock(async () => currentUser);
const listDigitalEmployeeRuns = mock(async () => null);
const listDigitalEmployeeTasks = mock(async () => nextResult);
const listDigitalEmployeeMemories = mock(async () => null);
const redirect = mock((location: string) => {
  throw new Error(`redirect:${location}`);
});

const DigitalEmployeeTaskList = mock((props: Record<string, unknown>) => ({
  __mockComponent: "DigitalEmployeeTaskList",
  props,
}));

mock.module("next/navigation", () => ({
  redirect,
}));

mock.module("@/lib/auth-server", () => ({
  getUser,
}));

mock.module("@/lib/digital-employees/service", () => ({
  listDigitalEmployeeRuns,
  listDigitalEmployeeTasks,
  listDigitalEmployeeMemories,
}));

mock.module("@/components/digital-employees/digital-employee-task-list", () => ({
  DigitalEmployeeTaskList,
}));

const pageModulePromise = import("./page");

function getListElementProps(element: any) {
  return element.props.children[1].props;
}

describe("digital employee tasks page", () => {
  afterEach(() => {
    currentUser = { id: "user_1" };
    nextResult = { viewer: { isAdmin: true }, tasks: [] };
    getUser.mockClear();
    listDigitalEmployeeTasks.mockClear();
    redirect.mockClear();
    DigitalEmployeeTaskList.mockClear();
  });

  it("passes valid task view params through to the task list", async () => {
    const { default: Page } = await pageModulePromise;

    const element = await Page({
      params: Promise.resolve({ id: "employee_1" }),
      searchParams: Promise.resolve({
        view: "attention",
        attentionKind: "failed",
        focusTask: "task_1",
      }),
    });

    expect(getListElementProps(element)).toMatchObject({
      employeeId: "employee_1",
      initialQuickView: "attention",
      initialAttentionKind: "failed",
      initialFocusedTaskId: "task_1",
      isAdmin: true,
      tasks: [],
    });
  });

  it("falls back to default task filters when params are invalid or missing", async () => {
    const { default: Page } = await pageModulePromise;

    const element = await Page({
      params: Promise.resolve({ id: "employee_1" }),
      searchParams: Promise.resolve({
        view: "invalid",
        attentionKind: "invalid",
        focusTask: "   ",
      }),
    });

    expect(getListElementProps(element)).toMatchObject({
      initialQuickView: "all",
      initialAttentionKind: "all",
      initialFocusedTaskId: null,
    });
  });

  it("redirects to login when there is no user session", async () => {
    currentUser = null;
    const { default: Page } = await pageModulePromise;

    await expect(
      Page({
        params: Promise.resolve({ id: "employee_1" }),
        searchParams: Promise.resolve({}),
      })
    ).rejects.toThrow("redirect:/auth/login");
  });

  it("redirects to the list page when the employee tasks are not visible", async () => {
    nextResult = null;
    const { default: Page } = await pageModulePromise;

    await expect(
      Page({
        params: Promise.resolve({ id: "employee_1" }),
        searchParams: Promise.resolve({}),
      })
    ).rejects.toThrow("redirect:/console/digital-employees");
  });
});
