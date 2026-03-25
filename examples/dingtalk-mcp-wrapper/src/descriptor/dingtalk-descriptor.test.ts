import { describe, expect, it } from "bun:test";

import { getIntegrationDescriptor, listIntegrationTools } from "./dingtalk-descriptor";

describe("dingtalk wrapper descriptor", () => {
  it("describes a managed integration with governance endpoints and planned tool catalog entries", () => {
    const descriptor = getIntegrationDescriptor();

    expect(descriptor.integrationKey).toBe("dingtalk");
    expect(descriptor.installExperience).toBe("guided");
    expect(descriptor.integrationMode).toBe("managed");
    expect(descriptor.businessTools).toEqual(["dingtalk.message.send", "dingtalk.report.fetch"]);
    expect(descriptor.governanceTools).toEqual([
      "integration.describe",
      "integration.get_setup_schema",
      "integration.get_setup_status",
      "integration.validate_setup",
      "integration.list_tools",
    ]);
  });

  it("returns marketplace-style tool entries for the integration", () => {
    expect(listIntegrationTools()).toEqual([
      {
        toolKey: "dingtalk.message.send",
        displayName: "发送钉钉消息",
        executionMode: "draft_then_execute",
        kind: "deliver",
        riskLevel: "high",
      },
      {
        toolKey: "dingtalk.report.fetch",
        displayName: "拉取钉钉日报",
        executionMode: "direct",
        kind: "read",
        riskLevel: "medium",
      },
    ]);
  });
});
