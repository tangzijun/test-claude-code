import { describe, expect, it } from "bun:test";
import {
  calculateRemainingSubscriptionValue,
  getSubscriptionEndDate,
} from "@/lib/billing/subscription";

describe("calculateRemainingSubscriptionValue", () => {
  it("returns full remaining value for a monthly plan based on 30-day cycle", () => {
    const value = calculateRemainingSubscriptionValue({
      price: "300.00",
      cycle: "monthly",
      now: new Date("2026-03-18T00:00:00.000Z"),
      endDate: new Date("2026-03-28T00:00:00.000Z"),
    });

    expect(value).toBe("100.00");
  });

  it("returns full remaining value for a yearly plan based on 365-day cycle", () => {
    const value = calculateRemainingSubscriptionValue({
      price: "3650.00",
      cycle: "yearly",
      now: new Date("2026-03-18T00:00:00.000Z"),
      endDate: new Date("2026-04-17T00:00:00.000Z"),
    });

    expect(value).toBe("300.00");
  });

  it("returns zero when the subscription is already expired", () => {
    const value = calculateRemainingSubscriptionValue({
      price: "300.00",
      cycle: "monthly",
      now: new Date("2026-03-18T00:00:00.000Z"),
      endDate: new Date("2026-03-17T00:00:00.000Z"),
    });

    expect(value).toBe("0.00");
  });
});

describe("getSubscriptionEndDate", () => {
  it("adds one month for monthly subscriptions", () => {
    const endDate = getSubscriptionEndDate({
      cycle: "monthly",
      now: new Date("2026-03-18T00:00:00.000Z"),
    });

    expect(endDate.toISOString()).toBe("2026-04-18T00:00:00.000Z");
  });

  it("adds one year for yearly subscriptions", () => {
    const endDate = getSubscriptionEndDate({
      cycle: "yearly",
      now: new Date("2026-03-18T00:00:00.000Z"),
    });

    expect(endDate.toISOString()).toBe("2027-03-18T00:00:00.000Z");
  });
});
