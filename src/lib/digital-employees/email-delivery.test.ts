import { afterEach, describe, expect, it, mock } from "bun:test";
import {
  resetDigitalEmployeeEmailDeliveryAdapter,
  sendDigitalEmployeeEmail,
  setDigitalEmployeeEmailDeliveryAdapter,
} from "@/lib/digital-employees/email-delivery";

describe("digital employee email delivery", () => {
  afterEach(() => {
    resetDigitalEmployeeEmailDeliveryAdapter();
  });

  it("fails closed when no email delivery adapter is configured", async () => {
    await expect(
      sendDigitalEmployeeEmail({
        employeeId: "employee_1",
        taskId: "task_1",
        goal: "每天发送销售洞察",
        targetAudience: ["boss"],
        triggeredBy: "user_1",
        triggeredAt: new Date("2026-03-21T09:30:00.000Z"),
        executionSource: "manual",
      })
    ).rejects.toThrow("digital employee email delivery adapter not configured");
  });

  it("delegates delivery to the configured adapter", async () => {
    const adapter = mock(async () => ({
      deliveryId: "delivery_1",
      channel: "email" as const,
      deliveredAt: "2026-03-21T09:30:00.000Z",
    }));

    setDigitalEmployeeEmailDeliveryAdapter(adapter);

    await expect(
      sendDigitalEmployeeEmail({
        employeeId: "employee_1",
        taskId: "task_1",
        goal: "每天发送销售洞察",
        targetAudience: ["boss"],
        triggeredBy: "user_1",
        triggeredAt: new Date("2026-03-21T09:30:00.000Z"),
        executionSource: "manual",
      })
    ).resolves.toEqual({
      deliveryId: "delivery_1",
      channel: "email",
      deliveredAt: "2026-03-21T09:30:00.000Z",
    });

    expect(adapter).toHaveBeenCalledWith({
      employeeId: "employee_1",
      taskId: "task_1",
      goal: "每天发送销售洞察",
      targetAudience: ["boss"],
      triggeredBy: "user_1",
      triggeredAt: new Date("2026-03-21T09:30:00.000Z"),
      executionSource: "manual",
    });
  });
});
