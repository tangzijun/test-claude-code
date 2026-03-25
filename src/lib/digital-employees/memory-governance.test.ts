import { describe, expect, it } from "bun:test";
import {
  buildMemoryInvalidationRunArtifacts,
  buildMemoryReactivationRunArtifacts,
} from "@/lib/digital-employees/service";

describe("digital employee memory governance artifacts", () => {
  it("builds invalidation run artifacts for a governed memory", () => {
    const now = new Date("2026-03-20T07:00:00.000Z");
    const artifacts = buildMemoryInvalidationRunArtifacts({
      employeeId: "employee_1",
      memoryId: "memory_1",
      summary: "系统已创建长期任务。",
      sourceType: "manual_governance",
      userId: "user_1",
      now,
    });

    expect(artifacts.run.resultSummary).toBe("长期记忆已标记失效");
    expect(artifacts.run.startedAt).toEqual(now);
    expect(artifacts.run.finishedAt).toEqual(now);
    expect(artifacts.run.resultPayload).toEqual({
      memoryId: "memory_1",
      status: "invalidated",
      summary: "系统已创建长期任务。",
    });
    expect(artifacts.audits.map((audit) => audit.eventType)).toEqual([
      "memory_invalidated",
      "truth_rendered",
    ]);
    expect(artifacts.audits[0]?.payload).toMatchObject({
      sourceType: "manual_governance",
    });
    expect(artifacts.audits.every((audit) => audit.createdAt.getTime() === now.getTime())).toBe(
      true
    );
  });

  it("builds reactivation run artifacts for a governed memory", () => {
    const now = new Date("2026-03-20T08:00:00.000Z");
    const artifacts = buildMemoryReactivationRunArtifacts({
      employeeId: "employee_1",
      memoryId: "memory_1",
      summary: "系统已创建长期任务。",
      sourceType: "runtime_recommendation",
      userId: "user_1",
      now,
    });

    expect(artifacts.run.resultSummary).toBe("长期记忆已恢复有效");
    expect(artifacts.run.startedAt).toEqual(now);
    expect(artifacts.run.finishedAt).toEqual(now);
    expect(artifacts.run.resultPayload).toEqual({
      memoryId: "memory_1",
      status: "active",
      summary: "系统已创建长期任务。",
    });
    expect(artifacts.audits.map((audit) => audit.eventType)).toEqual([
      "memory_reactivated",
      "truth_rendered",
    ]);
    expect(artifacts.audits[0]?.payload).toMatchObject({
      sourceType: "runtime_recommendation",
    });
    expect(artifacts.audits.every((audit) => audit.createdAt.getTime() === now.getTime())).toBe(
      true
    );
  });
});
