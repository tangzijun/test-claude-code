import { afterEach, describe, expect, it, mock } from "bun:test";

let currentUser: { id: string } | null = { id: "user_1" };
let nextItems: unknown[] = [];
let nextCreateAbility = { allowed: true };

const getUser = mock(async () => currentUser);
const listVisibleDigitalEmployees = mock(async () => nextItems);
const canCreateDigitalEmployee = mock(async () => nextCreateAbility);
const redirect = mock((location: string) => {
  throw new Error(`redirect:${location}`);
});

const DigitalEmployeeList = mock((props: Record<string, unknown>) => ({
  __mockComponent: "DigitalEmployeeList",
  props,
}));

mock.module("next/navigation", () => ({
  redirect,
}));

mock.module("@/lib/auth-server", () => ({
  getUser,
}));

mock.module("@/lib/digital-employees/service", () => ({
  listVisibleDigitalEmployees,
  canCreateDigitalEmployee,
}));

mock.module("@/components/digital-employees/digital-employee-list", () => ({
  DigitalEmployeeList,
}));

const pageModulePromise = import("./page");

function flattenElements(node: any): any[] {
  if (!node) return [];
  const children = Array.isArray(node.props?.children)
    ? node.props.children
    : node.props?.children
      ? [node.props.children]
      : [];
  return [node, ...children.flatMap((child: any) => flattenElements(child))];
}

describe("digital employees page", () => {
  afterEach(() => {
    currentUser = { id: "user_1" };
    nextItems = [];
    nextCreateAbility = { allowed: true };
    getUser.mockClear();
    listVisibleDigitalEmployees.mockClear();
    canCreateDigitalEmployee.mockClear();
    redirect.mockClear();
    DigitalEmployeeList.mockClear();
  });

  it("passes managed integration selection hints to the list component", async () => {
    const { default: Page } = await pageModulePromise;

    const element = await Page({
      searchParams: Promise.resolve({
        integrationKey: "external_messaging",
        toolKey: "external.message.send",
      }),
    });

    expect(flattenElements(element)).toContainEqual(
      expect.objectContaining({
        type: DigitalEmployeeList,
        props: expect.objectContaining({
          items: [],
          selectionHint: {
            integrationKey: "external_messaging",
            toolKey: "external.message.send",
          },
        }),
      })
    );
  });

  it("redirects to login when there is no user session", async () => {
    currentUser = null;
    const { default: Page } = await pageModulePromise;

    await expect(
      Page({
        searchParams: Promise.resolve({}),
      })
    ).rejects.toThrow("redirect:/auth/login");
  });
});
