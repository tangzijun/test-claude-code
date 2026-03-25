import { beforeEach, describe, expect, it } from "bun:test";

import { createHttpHandler } from "./http";
import { createMockDingTalkProvider } from "./providers/mock-dingtalk-provider";
import { createMemoryConfigStore } from "./store/memory-config-store";

describe("dingtalk wrapper http governance api", () => {
  const store = createMemoryConfigStore();
  const handle = createHttpHandler({
    provider: createMockDingTalkProvider(),
    store,
  });

  beforeEach(async () => {
    await store.setConfig({});
    await store.setAuthorized(false);
  });

  it("returns integration metadata and setup schema", async () => {
    const describeResponse = await handle(
      new Request("http://wrapper.local/managed-integration/describe")
    );
    const schemaResponse = await handle(
      new Request("http://wrapper.local/managed-integration/setup-schema")
    );

    await expect(describeResponse.json()).resolves.toEqual(
      expect.objectContaining({
        integrationKey: "dingtalk",
        displayName: "钉钉",
      })
    );
    await expect(schemaResponse.json()).resolves.toEqual(
      expect.objectContaining({
        fields: expect.arrayContaining([
          expect.objectContaining({ key: "appKey" }),
          expect.objectContaining({ key: "appSecret" }),
          expect.objectContaining({ key: "agentId" }),
        ]),
      })
    );
  });

  it("applies setup, reports auth pending, then completes authorization", async () => {
    const applyResponse = await handle(
      new Request("http://wrapper.local/managed-integration/apply-setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          config: {
            appKey: "ding-app-key",
            appSecret: "ding-secret",
            agentId: "100001",
          },
        }),
      })
    );

    await expect(applyResponse.json()).resolves.toEqual({
      validation: {
        valid: true,
        healthState: "reauth_required",
        grantedScopes: [],
        errors: [],
      },
      setupStatus: {
        actionLabel: "前往钉钉完成授权",
        actionUrl: "http://localhost:4318/managed-integration/authorize/start",
        healthState: "reauth_required",
        installationState: "needs_auth",
        message: "钉钉集成配置已保存，请先完成外部授权。",
        missingFields: [],
        nextAction: "open_oauth",
      },
    });

    const authorizeResponse = await handle(
      new Request("http://wrapper.local/managed-integration/complete-authorization", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          authorizationCode: "oauth-code-123",
        }),
      })
    );

    await expect(authorizeResponse.json()).resolves.toEqual({
      validation: {
        valid: true,
        healthState: "ok",
        grantedScopes: ["message.send", "report.read"],
        errors: [],
      },
      setupStatus: {
        healthState: "ok",
        installationState: "ready",
        message: "钉钉集成已就绪，可继续绑定工具。",
        missingFields: [],
        nextAction: "none",
      },
    });
  });

  it("renders a mock authorization page that preserves callback state", async () => {
    const response = await handle(
      new Request(
        "http://wrapper.local/managed-integration/authorize/start?state=signed-state-value"
      )
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain("text/html");

    const html = await response.text();
    expect(html).toContain("模拟钉钉授权");
    expect(html).toContain("signed-state-value");
    expect(html).toContain("/managed-integration/authorize/callback?result=success");
    expect(html).toContain("/managed-integration/authorize/callback?result=denied");
  });

  it("redirects mock authorization results back into Agent OS callback flow", async () => {
    const successResponse = await handle(
      new Request(
        "http://wrapper.local/managed-integration/authorize/callback?result=success&state=signed-state-value"
      )
    );
    expect(successResponse.status).toBe(302);
    expect(successResponse.headers.get("Location")).toBe(
      "http://localhost:3008/console/managed-integrations/external_messaging/callback?state=signed-state-value&code=mock-oauth-code"
    );
    expect(await store.isAuthorized()).toBeTrue();

    await store.setAuthorized(false);

    const deniedResponse = await handle(
      new Request(
        "http://wrapper.local/managed-integration/authorize/callback?result=denied&state=signed-state-value"
      )
    );
    expect(deniedResponse.status).toBe(302);
    expect(deniedResponse.headers.get("Location")).toBe(
      "http://localhost:3008/console/managed-integrations/external_messaging/callback?state=signed-state-value&error=access_denied&error_description=%E7%94%A8%E6%88%B7%E5%8F%96%E6%B6%88%E4%BA%86%E6%A8%A1%E6%8B%9F%E6%8E%88%E6%9D%83"
    );
    expect(await store.isAuthorized()).toBeFalse();
  });
});
