import { describe, expect, it } from "bun:test";

import {
  readAuthorizationGuidance,
  readAuthorizationPrimaryActionLabel,
  readAuthorizationScopeSummary,
} from "@/components/digital-employees/managed-integration-authorize-client";

describe("managed integration authorize client helpers", () => {
  it("describes missing config before auth can continue", () => {
    expect(
      readAuthorizationGuidance(
        {
          installationState: "needs_config",
          healthState: "unknown",
          missingFields: ["clientId", "clientSecret"],
          nextAction: "fill_config",
        },
        null
      )
    ).toBe("当前集成还缺少必要配置：clientId、clientSecret。请先返回上一页补全后再继续授权。");
  });

  it("describes the auth step when setup is waiting for authorization", () => {
    expect(
      readAuthorizationGuidance(
        {
          installationState: "needs_auth",
          healthState: "reauth_required",
          missingFields: [],
          nextAction: "open_oauth",
        },
        null
      )
    ).toBe("当前集成配置已保存，下一步是完成外部授权。授权完成后，系统会刷新状态并允许启用工具。");
  });

  it("includes the latest error when auth state is abnormal", () => {
    expect(
      readAuthorizationGuidance(
        {
          installationState: "error",
          healthState: "error",
          missingFields: [],
          nextAction: "recheck",
        },
        "scope 不足"
      )
    ).toBe("最近一次状态检查失败：scope 不足。请完成授权后重新返回并重试。");
  });

  it("prefers provider callback errors when authorization is rejected upstream", () => {
    expect(
      readAuthorizationGuidance(
        {
          installationState: "needs_auth",
          healthState: "reauth_required",
          missingFields: [],
          nextAction: "open_oauth",
        },
        null,
        "access_denied"
      )
    ).toBe("外部授权返回了错误：access_denied。请重新发起授权，或联系组织管理员检查当前集成配置。");
  });

  it("summarizes granted scopes against candidate tools", () => {
    expect(
      readAuthorizationScopeSummary({
        tools: [
          { toolKey: "external.message.send", purpose: "发送外部消息" },
          { toolKey: "external.report.fetch", purpose: "拉取外部日报" },
        ],
        capabilityScope: [],
      })
    ).toBe("授权完成后预计启用 2 个工具：发送外部消息、拉取外部日报");

    expect(
      readAuthorizationScopeSummary({
        tools: [
          { toolKey: "external.message.send", purpose: "发送外部消息" },
          { toolKey: "external.report.fetch", purpose: "拉取外部日报" },
        ],
        capabilityScope: ["external.message.send"],
      })
    ).toBe("当前已授予 1 个工具：发送外部消息");
  });

  it("adapts the primary action label to callback state", () => {
    expect(readAuthorizationPrimaryActionLabel("oauth-code-123", null)).toBe(
      "确认接收授权并返回"
    );
    expect(readAuthorizationPrimaryActionLabel(null, "access_denied")).toBe("返回上一页");
    expect(readAuthorizationPrimaryActionLabel(null, null)).toBe("完成授权并返回");
  });
});
