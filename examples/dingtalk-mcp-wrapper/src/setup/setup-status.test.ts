import { describe, expect, it } from "bun:test";

import { createMemoryConfigStore } from "../store/memory-config-store";
import { getSetupStatus } from "./setup-status";

describe("dingtalk wrapper setup status", () => {
  it("returns not_started when no configuration exists", async () => {
    const store = createMemoryConfigStore();

    await expect(getSetupStatus(store)).resolves.toEqual({
      healthState: "unknown",
      installationState: "not_started",
      message: "钉钉集成尚未开始配置。",
      missingFields: ["appKey", "appSecret", "agentId"],
      nextAction: "fill_config",
    });
  });

  it("returns needs_config when some required fields are missing", async () => {
    const store = createMemoryConfigStore({
      appKey: "ding-app-key",
    });

    await expect(getSetupStatus(store)).resolves.toEqual({
      healthState: "unknown",
      installationState: "needs_config",
      message: "钉钉集成配置未完成，请补全必填字段。",
      missingFields: ["appSecret", "agentId"],
      nextAction: "fill_config",
    });
  });

  it("returns needs_auth with an authorize link when configuration is complete but external auth is pending", async () => {
    const store = createMemoryConfigStore({
      agentId: "100001",
      appKey: "ding-app-key",
      appSecret: "ding-secret",
    });

    await expect(getSetupStatus(store)).resolves.toEqual({
      actionLabel: "前往钉钉完成授权",
      actionUrl: "http://localhost:4318/managed-integration/authorize/start",
      healthState: "reauth_required",
      installationState: "needs_auth",
      message: "钉钉集成配置已保存，请先完成外部授权。",
      missingFields: [],
      nextAction: "open_oauth",
    });
  });

  it("returns ready when configuration is complete and external auth has finished", async () => {
    const store = createMemoryConfigStore(
      {
        agentId: "100001",
        appKey: "ding-app-key",
        appSecret: "ding-secret",
      },
      { authorized: true }
    );

    await expect(getSetupStatus(store)).resolves.toEqual({
      healthState: "ok",
      installationState: "ready",
      message: "钉钉集成已就绪，可继续绑定工具。",
      missingFields: [],
      nextAction: "none",
    });
  });
});
