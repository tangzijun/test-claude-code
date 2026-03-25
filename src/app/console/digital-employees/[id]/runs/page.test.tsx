import { afterEach, describe, expect, it, mock } from "bun:test";

let currentUser: { id: string } | null = { id: "user_1" };
let nextResult: {
  runs: unknown[];
} | null = {
  runs: [],
};

const getUser = mock(async () => currentUser);
const listDigitalEmployeeRuns = mock(async () => nextResult);
const listDigitalEmployeeTasks = mock(async () => null);
const listDigitalEmployeeMemories = mock(async () => null);
const redirect = mock((location: string) => {
  throw new Error(`redirect:${location}`);
});

const DigitalEmployeeRunList = mock((props: Record<string, unknown>) => ({
  __mockComponent: "DigitalEmployeeRunList",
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

mock.module("@/components/digital-employees/digital-employee-run-list", () => ({
  DigitalEmployeeRunList,
}));

const pageModulePromise = import("./page");

function getListElementProps(element: any) {
  return element.props.children[1].props;
}

describe("digital employee runs page", () => {
  afterEach(() => {
    currentUser = { id: "user_1" };
    nextResult = { runs: [] };
    getUser.mockClear();
    listDigitalEmployeeRuns.mockClear();
    redirect.mockClear();
    DigitalEmployeeRunList.mockClear();
  });

  it("passes valid deep-link params through to the run list", async () => {
    const { default: Page } = await pageModulePromise;

    const element = await Page({
      params: Promise.resolve({ id: "employee_1" }),
      searchParams: Promise.resolve({
        focusRun: "run_failed_1",
        focusMemory: "memory_1",
        focusMemoryView: "runtime_recommendation",
        view: "attention",
        attentionKind: "failed",
        governanceKind: "memory",
        truthState: "未完成",
        draftType: "none",
        triggerType: "event_run",
        taskId: "task_1",
      }),
    });

    expect(listDigitalEmployeeRuns).toHaveBeenCalledWith("user_1", "employee_1");
    expect(getListElementProps(element)).toMatchObject({
      employeeId: "employee_1",
      runs: [],
      focusedRunId: "run_failed_1",
      focusedMemoryId: "memory_1",
      focusedMemoryView: "runtime_recommendation",
      initialQuickView: "attention",
      initialAttentionKind: "failed",
      initialGovernanceKind: "memory",
      initialTruthState: "未完成",
      initialDraftType: "none",
      initialTriggerType: "event_run",
      initialTaskId: "task_1",
    });
  });

  it("falls back to default run filters when params are invalid or missing", async () => {
    const { default: Page } = await pageModulePromise;

    const element = await Page({
      params: Promise.resolve({ id: "employee_1" }),
      searchParams: Promise.resolve({
        focusRun: undefined,
        focusMemory: undefined,
        focusMemoryView: undefined,
        view: "invalid",
        attentionKind: "broken",
        governanceKind: "broken",
        truthState: "broken",
        draftType: "broken",
        triggerType: "broken",
        taskId: "   ",
      }),
    });

    expect(getListElementProps(element)).toMatchObject({
      focusedRunId: null,
      focusedMemoryId: null,
      focusedMemoryView: null,
      initialQuickView: "all",
      initialAttentionKind: "all",
      initialGovernanceKind: "all",
      initialTruthState: "all",
      initialDraftType: "all",
      initialTriggerType: "all",
      initialTaskId: "all",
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

  it("redirects to the list page when the employee runs are not visible", async () => {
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
