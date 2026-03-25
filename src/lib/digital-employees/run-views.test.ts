import { describe, expect, it } from "bun:test";
import {
  resolveDigitalEmployeeRunAttentionKind,
  resolveDigitalEmployeeRunQuickView,
} from "@/lib/digital-employees/run-views";

describe("digital employee run view helpers", () => {
  it("resolves valid quick views and falls back to all", () => {
    expect(resolveDigitalEmployeeRunQuickView("governance")).toBe("governance");
    expect(resolveDigitalEmployeeRunQuickView("attention")).toBe("attention");
    expect(resolveDigitalEmployeeRunQuickView("unknown")).toBe("all");
    expect(resolveDigitalEmployeeRunQuickView(null)).toBe("all");
  });

  it("resolves valid attention kinds and falls back to all", () => {
    expect(resolveDigitalEmployeeRunAttentionKind("failed")).toBe("failed");
    expect(resolveDigitalEmployeeRunAttentionKind("stalled")).toBe("stalled");
    expect(resolveDigitalEmployeeRunAttentionKind("unknown")).toBe("all");
    expect(resolveDigitalEmployeeRunAttentionKind(null)).toBe("all");
  });
});
