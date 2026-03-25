import { afterEach, describe, expect, it, mock } from "bun:test";

let currentUser: { id: string } | null = { id: "user_1" };
let nextResult:
  | {
      viewer: { capabilities: string[] };
      memories: unknown[];
    }
  | null = {
  viewer: { capabilities: ["use", "memory_manage"] },
  memories: [],
};

const getUser = mock(async () => currentUser);
const listDigitalEmployeeRuns = mock(async () => null);
const listDigitalEmployeeTasks = mock(async () => null);
const listDigitalEmployeeMemories = mock(async () => nextResult);
const redirect = mock((location: string) => {
  throw new Error(`redirect:${location}`);
});

const DigitalEmployeeMemoryList = mock((props: Record<string, unknown>) => ({
  __mockComponent: "DigitalEmployeeMemoryList",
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

mock.module("@/components/digital-employees/digital-employee-memory-list", () => ({
  DigitalEmployeeMemoryList,
}));

const pageModulePromise = import("./page");

function getListElementProps(element: any) {
  return element.props.children[1].props;
}

describe("digital employee memories page", () => {
  afterEach(() => {
    currentUser = { id: "user_1" };
    nextResult = { viewer: { capabilities: ["use", "memory_manage"] }, memories: [] };
    getUser.mockClear();
    listDigitalEmployeeMemories.mockClear();
    redirect.mockClear();
    DigitalEmployeeMemoryList.mockClear();
  });

  it("passes valid memory deep-link params through to the memory list", async () => {
    const { default: Page } = await pageModulePromise;

    const element = await Page({
      params: Promise.resolve({ id: "employee_1" }),
      searchParams: Promise.resolve({
        view: "runtime_recommendation",
        focusMemory: "memory_1",
      }),
    });

    expect(getListElementProps(element)).toMatchObject({
      employeeId: "employee_1",
      initialQuickView: "runtime_recommendation",
      focusedMemoryId: "memory_1",
      canManageMemories: true,
      memories: [],
    });
  });

  it("falls back to the default memory view when params are invalid or missing", async () => {
    nextResult = { viewer: { capabilities: ["use"] }, memories: [] };
    const { default: Page } = await pageModulePromise;

    const element = await Page({
      params: Promise.resolve({ id: "employee_1" }),
      searchParams: Promise.resolve({
        view: "invalid",
      }),
    });

    expect(getListElementProps(element)).toMatchObject({
      initialQuickView: "all",
      focusedMemoryId: null,
      canManageMemories: false,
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

  it("redirects to the list page when the employee memories are not visible", async () => {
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
