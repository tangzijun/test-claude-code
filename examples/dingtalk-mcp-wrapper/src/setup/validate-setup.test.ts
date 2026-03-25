import { describe, expect, it } from "bun:test";

import { createMockDingTalkProvider } from "../providers/mock-dingtalk-provider";
import { validateSetup } from "./validate-setup";

describe("dingtalk wrapper setup validation", () => {
  it("rejects incomplete configuration before calling the provider", async () => {
    const provider = createMockDingTalkProvider();

    await expect(
      validateSetup(provider, {
        appKey: "ding-app-key",
      })
    ).resolves.toEqual({
      errors: [
        { field: "appSecret", message: "缺少必填配置项" },
        { field: "agentId", message: "缺少必填配置项" },
      ],
      grantedScopes: [],
      healthState: "error",
      valid: false,
    });
  });

  it("returns provider validation details when configuration is complete", async () => {
    const provider = createMockDingTalkProvider();

    await expect(
      validateSetup(provider, {
        agentId: "100001",
        appKey: "ding-app-key",
        appSecret: "ding-secret",
      })
    ).resolves.toEqual({
      errors: [],
      grantedScopes: ["message.send", "report.read"],
      healthState: "ok",
      valid: true,
    });
  });
});
