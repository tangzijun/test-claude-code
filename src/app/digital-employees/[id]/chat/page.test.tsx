import { afterEach, describe, expect, it, mock } from "bun:test";

let currentUser: { id: string } | null = { id: "user_1" };
let nextDetail:
  | {
      employee: {
        id: string;
        orgId: string;
        name: string;
        status: "active" | "paused";
      };
      persona: {
        identity: string;
        responsibilities: string[];
      };
    }
  | null = {
  employee: {
    id: "employee_1",
    orgId: "org_1",
    name: "运营助理",
    status: "active",
  },
  persona: {
    identity: "组织运营观察员",
    responsibilities: ["日报汇总", "周报整理"],
  },
};
let nextMessages = [
  {
    id: "message_1",
    type: "assistant",
    content: "你好，我已进入协作状态",
  },
];

const getUser = mock(async () => currentUser);
const getDigitalEmployeeDetail = mock(async () => nextDetail);
const listDigitalEmployeeChatMessages = mock(async () => nextMessages);
const redirect = mock((location: string) => {
  throw new Error(`redirect:${location}`);
});

const DigitalEmployeeChat = mock((props: Record<string, unknown>) => ({
  __mockComponent: "DigitalEmployeeChat",
  props,
}));

mock.module("next/navigation", () => ({
  redirect,
}));

mock.module("@/lib/auth-server", () => ({
  getUser,
}));

mock.module("@/lib/digital-employees/service", () => ({
  getDigitalEmployeeDetail,
  listDigitalEmployeeChatMessages,
}));

mock.module("@/components/digital-employees/digital-employee-chat", () => ({
  DigitalEmployeeChat,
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

describe("digital employee chat page", () => {
  afterEach(() => {
    currentUser = { id: "user_1" };
    nextDetail = {
      employee: {
        id: "employee_1",
        orgId: "org_1",
        name: "运营助理",
        status: "active",
      },
      persona: {
        identity: "组织运营观察员",
        responsibilities: ["日报汇总", "周报整理"],
      },
    };
    nextMessages = [
      {
        id: "message_1",
        type: "assistant",
        content: "你好，我已进入协作状态",
      },
    ];
    getUser.mockClear();
    getDigitalEmployeeDetail.mockClear();
    listDigitalEmployeeChatMessages.mockClear();
    redirect.mockClear();
    DigitalEmployeeChat.mockClear();
  });

  it("passes employee status and persona summary props to the chat component", async () => {
    const { default: Page } = await pageModulePromise;

    const element = await Page({
      params: Promise.resolve({ id: "employee_1" }),
    });

    expect(flattenElements(element)).toContainEqual(
      expect.objectContaining({
        type: DigitalEmployeeChat,
        props: expect.objectContaining({
          employeeId: "employee_1",
          employeeName: "运营助理",
          employeeStatus: "active",
          identity: "组织运营观察员",
          responsibilities: ["日报汇总", "周报整理"],
          initialMessages: nextMessages,
        }),
      })
    );
  });

  it("redirects to login when the user is not signed in", async () => {
    currentUser = null;
    const { default: Page } = await pageModulePromise;

    await expect(
      Page({
        params: Promise.resolve({ id: "employee_1" }),
      })
    ).rejects.toThrow("redirect:/auth/login");
  });

  it("redirects back to the digital employee console when the employee is missing", async () => {
    nextDetail = null;
    const { default: Page } = await pageModulePromise;

    await expect(
      Page({
        params: Promise.resolve({ id: "employee_1" }),
      })
    ).rejects.toThrow("redirect:/console/digital-employees");
  });
});
