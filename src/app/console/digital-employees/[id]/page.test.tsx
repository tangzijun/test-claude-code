import { afterEach, describe, expect, it, mock } from "bun:test";

let currentUser: { id: string } | null = { id: "user_1" };
let nextDetail:
  | {
      employee: { id: string; orgId: string; name: string };
      persona: {
        identity: string;
        responsibilities: string[];
        focusAreas: string[];
      };
      viewer: {
        isAdmin: boolean;
        canManageIntegrations: boolean;
        capabilities: string[];
      };
      creatorName: string;
    }
  | null = {
  employee: { id: "employee_1", orgId: "org_1", name: "运营助理" },
  persona: {
    identity: "组织运营观察员",
    responsibilities: ["日报"],
    focusAreas: ["组织趋势"],
  },
  viewer: {
    isAdmin: true,
    canManageIntegrations: true,
    capabilities: ["use", "admin"],
  },
  creatorName: "Alice",
};
let nextMemories: { memories: unknown[] } | null = { memories: [] };

const getUser = mock(async () => currentUser);
const getDigitalEmployeeDetail = mock(async () => nextDetail);
const listDigitalEmployeeMemories = mock(async () => nextMemories);
const resolveDigitalEmployeeToolPromptContexts = mock(() => []);
const redirect = mock((location: string) => {
  throw new Error(`redirect:${location}`);
});

const DigitalEmployeePersonaEditor = mock((props: Record<string, unknown>) => ({
  __mockComponent: "DigitalEmployeePersonaEditor",
  props,
}));
const ManagedIntegrationPanel = mock((props: Record<string, unknown>) => ({
  __mockComponent: "ManagedIntegrationPanel",
  props,
}));
const DigitalEmployeeToolList = mock((props: Record<string, unknown>) => ({
  __mockComponent: "DigitalEmployeeToolList",
  props,
}));
const DigitalEmployeeMemoryPreview = mock((props: Record<string, unknown>) => ({
  __mockComponent: "DigitalEmployeeMemoryPreview",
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
  listDigitalEmployeeMemories,
}));

mock.module("@/lib/digital-employees/tools/registry", () => ({
  DEFAULT_DIGITAL_EMPLOYEE_TOOL_KEYS: [],
  resolveDigitalEmployeeToolPromptContexts,
}));

mock.module("@/components/digital-employees/persona-editor", () => ({
  DigitalEmployeePersonaEditor,
}));

mock.module("@/components/digital-employees/managed-integration-panel", () => ({
  ManagedIntegrationPanel,
}));

mock.module("@/components/digital-employees/digital-employee-tool-list", () => ({
  DigitalEmployeeToolList,
}));

mock.module("@/components/digital-employees/digital-employee-memory-preview", () => ({
  DigitalEmployeeMemoryPreview,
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

function countElementsByType(node: any, type: unknown) {
  return flattenElements(node).filter((element) => element?.type === type).length;
}

describe("digital employee detail page", () => {
  afterEach(() => {
    currentUser = { id: "user_1" };
    nextDetail = {
      employee: { id: "employee_1", orgId: "org_1", name: "运营助理" },
      persona: {
        identity: "组织运营观察员",
        responsibilities: ["日报"],
        focusAreas: ["组织趋势"],
      },
      viewer: {
        isAdmin: true,
        canManageIntegrations: true,
        capabilities: ["use", "admin"],
      },
      creatorName: "Alice",
    };
    nextMemories = { memories: [] };
    getUser.mockClear();
    getDigitalEmployeeDetail.mockClear();
    listDigitalEmployeeMemories.mockClear();
    resolveDigitalEmployeeToolPromptContexts.mockClear();
    redirect.mockClear();
    DigitalEmployeePersonaEditor.mockClear();
    ManagedIntegrationPanel.mockClear();
    DigitalEmployeeToolList.mockClear();
    DigitalEmployeeMemoryPreview.mockClear();
  });

  it("renders the managed integration panel for org managers", async () => {
    const { default: Page } = await pageModulePromise;

    const element = await Page({
      params: Promise.resolve({ id: "employee_1" }),
      searchParams: Promise.resolve({}),
    });

    expect(countElementsByType(element, ManagedIntegrationPanel)).toBe(1);
    expect(flattenElements(element)).toContainEqual(
      expect.objectContaining({
        props: expect.objectContaining({
          orgId: "org_1",
          employeeId: "employee_1",
        }),
      })
    );
  });

  it("does not render the managed integration panel for employee admins without org integration permissions", async () => {
    nextDetail = {
      employee: { id: "employee_1", orgId: "org_1", name: "运营助理" },
      persona: {
        identity: "组织运营观察员",
        responsibilities: ["日报"],
        focusAreas: ["组织趋势"],
      },
      viewer: {
        isAdmin: true,
        canManageIntegrations: false,
        capabilities: ["use", "admin"],
      },
      creatorName: "Alice",
    };
    const { default: Page } = await pageModulePromise;

    const element = await Page({
      params: Promise.resolve({ id: "employee_1" }),
      searchParams: Promise.resolve({}),
    });

    expect(countElementsByType(element, ManagedIntegrationPanel)).toBe(0);
    expect(countElementsByType(element, DigitalEmployeePersonaEditor)).toBe(1);
  });

  it("passes managed integration focus params through to the panel", async () => {
    const { default: Page } = await pageModulePromise;

    const element = await Page({
      params: Promise.resolve({ id: "employee_1" }),
      searchParams: Promise.resolve({
        integrationKey: "external_messaging",
        toolKey: "external.message.send",
      }),
    });

    expect(flattenElements(element)).toContainEqual(
      expect.objectContaining({
        props: expect.objectContaining({
          orgId: "org_1",
          employeeId: "employee_1",
          selectedIntegrationKey: "external_messaging",
          selectedToolKey: "external.message.send",
        }),
      })
    );
  });
});
