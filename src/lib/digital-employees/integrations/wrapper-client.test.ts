import { afterEach, beforeEach, describe, expect, it, mock } from "bun:test";

const fetchMock = mock(async (input: string | URL, init?: RequestInit) => {
  const url = String(input);

  if (url.endsWith("/managed-integration/setup-schema")) {
    return new Response(
      JSON.stringify({
        fields: [{ key: "appKey", label: "App Key", type: "text", required: true }],
      })
    );
  }

  if (url.endsWith("/managed-integration/setup-status")) {
    return new Response(
      JSON.stringify({
        installationState: "needs_auth",
        healthState: "reauth_required",
        missingFields: [],
        nextAction: "open_oauth",
        actionLabel: "前往外部消息平台授权",
        actionUrl: "https://wrapper.example.com/oauth/start",
      })
    );
  }

  if (url.endsWith("/managed-integration/tools")) {
    return new Response(
      JSON.stringify({
        tools: [
          {
            toolKey: "wrapper.message.send",
            displayName: "发送外部消息",
            executionMode: "draft_then_execute",
            kind: "deliver",
            riskLevel: "high",
          },
          {
            toolKey: "wrapper.report.fetch",
            displayName: "拉取外部日报",
            executionMode: "direct",
            kind: "read",
            riskLevel: "medium",
          },
        ],
      })
    );
  }

  if (url.endsWith("/managed-integration/apply-setup")) {
    return new Response(
      JSON.stringify({
        validation: {
          valid: true,
          healthState: "reauth_required",
          grantedScopes: [],
          errors: [],
        },
        setupStatus: {
          installationState: "needs_auth",
          healthState: "reauth_required",
          missingFields: [],
          nextAction: "open_oauth",
        },
      })
    );
  }

  if (url.endsWith("/managed-integration/complete-authorization")) {
    return new Response(
      JSON.stringify({
        validation: {
          valid: true,
          healthState: "ok",
          grantedScopes: ["message.send"],
          errors: [],
        },
        setupStatus: {
          installationState: "ready",
          healthState: "ok",
          missingFields: [],
          nextAction: "none",
        },
      })
    );
  }

  throw new Error(`Unexpected request: ${url} ${init?.method ?? "GET"}`);
});

mock.module("@/lib/digital-employees/integrations/wrapper-client-runtime", () => ({
  getManagedIntegrationFetch: () => fetchMock,
}));

const clientModulePromise = import("@/lib/digital-employees/integrations/wrapper-client");

describe("managed integration wrapper client", () => {
  beforeEach(() => {
    fetchMock.mockClear();
  });

  afterEach(() => {
    fetchMock.mockClear();
  });

  it("loads remote setup schema", async () => {
    const {
      getManagedIntegrationSetupSchemaFromWrapper,
      getManagedIntegrationSetupStatusFromWrapper,
      getManagedIntegrationToolsFromWrapper,
    } = await clientModulePromise;

    await expect(
      getManagedIntegrationSetupSchemaFromWrapper("https://wrapper.example.com")
    ).resolves.toEqual({
      fields: [{ key: "appKey", label: "App Key", type: "text", required: true }],
    });

    await expect(
      getManagedIntegrationSetupStatusFromWrapper("https://wrapper.example.com")
    ).resolves.toEqual({
      installationState: "needs_auth",
      healthState: "reauth_required",
      missingFields: [],
      nextAction: "open_oauth",
      actionLabel: "前往外部消息平台授权",
      actionUrl: "https://wrapper.example.com/oauth/start",
    });

    await expect(
      getManagedIntegrationToolsFromWrapper("https://wrapper.example.com")
    ).resolves.toEqual([
      {
        toolKey: "wrapper.message.send",
        displayName: "发送外部消息",
        executionMode: "draft_then_execute",
        kind: "deliver",
        riskLevel: "high",
      },
      {
        toolKey: "wrapper.report.fetch",
        displayName: "拉取外部日报",
        executionMode: "direct",
        kind: "read",
        riskLevel: "medium",
      },
    ]);
  });

  it("applies setup and completes authorization through the wrapper", async () => {
    const {
      applyManagedIntegrationSetupThroughWrapper,
      completeManagedIntegrationAuthorizationThroughWrapper,
    } = await clientModulePromise;

    await expect(
      applyManagedIntegrationSetupThroughWrapper({
        endpoint: "https://wrapper.example.com",
        config: {
          appKey: "ding-app-key",
          appSecret: "ding-secret",
          agentId: "100001",
        },
      })
    ).resolves.toEqual({
      validation: {
        valid: true,
        healthState: "reauth_required",
        grantedScopes: [],
        errors: [],
      },
      setupStatus: {
        installationState: "needs_auth",
        healthState: "reauth_required",
        missingFields: [],
        nextAction: "open_oauth",
      },
    });

    await expect(
      completeManagedIntegrationAuthorizationThroughWrapper({
        endpoint: "https://wrapper.example.com",
        authorizationCode: "oauth-code-123",
      })
    ).resolves.toEqual({
      validation: {
        valid: true,
        healthState: "ok",
        grantedScopes: ["message.send"],
        errors: [],
      },
      setupStatus: {
        installationState: "ready",
        healthState: "ok",
        missingFields: [],
        nextAction: "none",
      },
    });
  });
});
