import { describe, expect, it } from "bun:test";
import {
  buildDigitalEmployeeMemoryPreviewListContext,
  buildDigitalEmployeeMemoryPreviewListLink,
  getDigitalEmployeeMemoryPreviewEmptyState,
  buildDigitalEmployeeMemoryPreviewLink,
  getDigitalEmployeeMemoryPreview,
} from "@/components/digital-employees/digital-employee-memory-preview";

const sampleMemories = [
  {
    id: "memory_1",
    runId: "run_1",
    memoryType: "observation",
    summary: "系统已创建长期任务。",
    rationale: "会影响后续自动执行",
    sourceType: "runtime_recommendation",
    status: "active",
    invalidatedAt: null,
    invalidatedBy: null,
    createdAt: new Date("2026-03-20T09:00:00.000Z"),
  },
  {
    id: "memory_2",
    runId: "run_2",
    memoryType: "observation",
    summary: "系统已更新数字员工设定。",
    rationale: "会影响后续身份表达",
    sourceType: "runtime_recommendation",
    status: "active",
    invalidatedAt: null,
    invalidatedBy: null,
    createdAt: new Date("2026-03-20T10:00:00.000Z"),
  },
  {
    id: "memory_3",
    runId: "run_3",
    memoryType: "observation",
    summary: "系统已按调度执行长期任务。",
    rationale: "会影响后续趋势判断",
    sourceType: "runtime_recommendation",
    status: "active",
    invalidatedAt: null,
    invalidatedBy: null,
    createdAt: new Date("2026-03-20T11:00:00.000Z"),
  },
  {
    id: "memory_4",
    runId: "run_4",
    memoryType: "observation",
    summary: "系统已再次执行长期任务。",
    rationale: "最近一次执行结果",
    sourceType: "manual_governance",
    status: "active",
    invalidatedAt: null,
    invalidatedBy: null,
    createdAt: new Date("2026-03-20T12:00:00.000Z"),
  },
  {
    id: "memory_5",
    runId: "run_5",
    memoryType: "observation",
    summary: "这条记忆已被标记失效。",
    rationale: "旧结论不再保留在预览里。",
    sourceType: "manual_governance",
    status: "invalidated",
    invalidatedAt: new Date("2026-03-20T13:00:00.000Z"),
    invalidatedBy: "user_admin",
    createdAt: new Date("2026-03-20T13:00:00.000Z"),
  },
];

describe("digital employee memory preview helpers", () => {
  it("returns the newest active memories first and respects the limit", () => {
    expect(getDigitalEmployeeMemoryPreview(sampleMemories, 3).map((memory) => memory.id)).toEqual([
      "memory_4",
      "memory_3",
      "memory_2",
    ]);
  });

  it("builds a memory preview link that focuses the selected memory", () => {
    expect(
      buildDigitalEmployeeMemoryPreviewLink("employee_1", sampleMemories[0])
    ).toBe(
      "/console/digital-employees/employee_1/memories?view=runtime_recommendation&focusMemory=memory_1"
    );
    expect(
      buildDigitalEmployeeMemoryPreviewLink("employee_1", sampleMemories[3])
    ).toBe(
      "/console/digital-employees/employee_1/memories?view=manual_governance&focusMemory=memory_4"
    );
  });

  it("builds a list link that focuses the newest preview memory when available", () => {
    expect(
      buildDigitalEmployeeMemoryPreviewListLink("employee_1", sampleMemories)
    ).toBe(
      "/console/digital-employees/employee_1/memories?view=manual_governance&focusMemory=memory_4"
    );
    expect(buildDigitalEmployeeMemoryPreviewListLink("employee_1", [])).toBe(
      "/console/digital-employees/employee_1/memories?view=recent"
    );
  });

  it("builds preview navigation context that explains the default focus", () => {
    expect(
      buildDigitalEmployeeMemoryPreviewListContext("employee_1", sampleMemories)
    ).toEqual({
      href: "/console/digital-employees/employee_1/memories?view=manual_governance&focusMemory=memory_4",
      label: "查看全部记忆",
      description: "打开后会定位到最新一条记忆，并尽量带到最匹配的记忆视图。",
    });

    expect(buildDigitalEmployeeMemoryPreviewListContext("employee_1", [])).toEqual(
      {
        href: "/console/digital-employees/employee_1/memories?view=recent",
        label: "查看全部记忆",
        description: "前往记忆列表查看所有长期记忆。",
      }
    );
  });

  it("falls back to invalidated view when only invalidated memories remain", () => {
    expect(
      buildDigitalEmployeeMemoryPreviewListContext("employee_1", [sampleMemories[4]])
    ).toEqual({
      href: "/console/digital-employees/employee_1/memories?view=invalidated&focusMemory=memory_5",
      label: "查看全部记忆",
      description: "当前只剩失效记忆，打开后会定位到最近一条已失效记忆。",
    });
  });

  it("describes preview empty states for invalidated-only employees", () => {
    expect(getDigitalEmployeeMemoryPreviewEmptyState([])).toBe(
      "还没有长期记忆，后续对话、治理动作和调度执行会在这里留下沉淀。"
    );
    expect(getDigitalEmployeeMemoryPreviewEmptyState([sampleMemories[4]])).toBe(
      "当前没有有效长期记忆，但仍可前往长期记忆页回看已失效记录。"
    );
  });
});
