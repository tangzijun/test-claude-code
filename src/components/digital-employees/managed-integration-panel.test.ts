import { describe, expect, it } from "bun:test";

import {
  buildSetupSteps,
  buildSetupFormState,
  isBindingAvailable,
  isEmployeeServiceBindingEnabled,
  shouldExpandManagedIntegrationTools,
  readManagedIntegrationConfigSummary,
  readManagedIntegrationConfigFields,
  readPrimaryAction,
  readManagedIntegrationSelectionGuidance,
  resolvePrimaryActionHref,
  readSetupGuidance,
  readBindingSummary,
  readSetupTone,
  shouldExpandManagedIntegrationConfig,
} from "@/components/digital-employees/managed-integration-panel";

describe("managed integration panel helpers", () => {
  it("builds setup form state from persisted installation config", () => {
    expect(
      buildSetupFormState([
        {
          integration: {
            integrationKey: "external_messaging",
            displayName: "外部消息集成",
            description: "连接外部消息工具。",
            integrationMode: "managed",
            providerKind: "mcp",
            installExperience: "guided",
            status: "active",
            categories: ["messaging"],
            toolsSummary: ["发送外部消息"],
            isOfficial: true,
          },
          descriptor: {
            integrationKey: "external_messaging",
            displayName: "外部消息集成",
            authMode: "oauth",
          },
          tools: [],
          setupSchema: {
            fields: [
              { key: "clientId", label: "Client ID", type: "text", required: true },
              { key: "clientSecret", label: "Client Secret", type: "secret", required: true },
            ],
          },
          setupStatus: {
            installationState: "ready",
            healthState: "ok",
            missingFields: [],
            nextAction: "none",
          },
          installation: {
            id: "install_1",
            orgId: "org_1",
            integrationKey: "external_messaging",
            status: "active",
            authMode: "oauth",
            config: {
              clientId: "client_1",
              clientSecret: "secret_1",
            },
            capabilityScope: ["external.message.send"],
            healthState: "ok",
            lastError: null,
          },
        },
      ])
    ).toEqual({
      external_messaging: {
        clientId: "client_1",
        clientSecret: "secret_1",
      },
    });
  });

  it("reads setup tone from installation state", () => {
    expect(
      readSetupTone({
        installationState: "ready",
        healthState: "ok",
        missingFields: [],
        nextAction: "none",
      })
    ).toBe("bg-emerald-100 text-emerald-800");
    expect(
      readSetupTone({
        installationState: "error",
        healthState: "error",
        missingFields: ["clientSecret"],
        nextAction: "fill_config",
      })
    ).toBe("bg-red-100 text-red-800");
  });

  it("builds setup guidance from setup status and recent errors", () => {
    expect(
      readSetupGuidance(
        {
          installationState: "not_started",
          healthState: "unknown",
          missingFields: ["clientId", "clientSecret"],
          nextAction: "fill_config",
        },
        null
      )
    ).toBe("先填写并保存必填配置项：clientId、clientSecret。");

    expect(
      readSetupGuidance(
        {
          installationState: "needs_auth",
          healthState: "reauth_required",
          missingFields: [],
          nextAction: "open_oauth",
        },
        null
      )
    ).toBe("当前集成需要重新授权，完成外部授权后再回来重新检查。");

    expect(
      readSetupGuidance(
        {
          installationState: "error",
          healthState: "error",
          missingFields: [],
          nextAction: "recheck",
        },
        "clientSecret 无效"
      )
    ).toBe("配置已经保存，但当前状态异常。请修正问题后重新检查。最近错误：clientSecret 无效");
  });

  it("builds guided setup steps from installation state", () => {
    expect(
      buildSetupSteps({
        installationState: "not_started",
        healthState: "unknown",
        missingFields: ["clientId"],
        nextAction: "fill_config",
      })
    ).toEqual([
      { key: "config", label: "填写配置", status: "current" },
      { key: "auth", label: "完成授权", status: "pending" },
      { key: "recheck", label: "重新检查", status: "pending" },
      { key: "binding", label: "启用工具", status: "pending" },
    ]);

    expect(
      buildSetupSteps({
        installationState: "needs_auth",
        healthState: "reauth_required",
        missingFields: [],
        nextAction: "open_oauth",
      })
    ).toEqual([
      { key: "config", label: "填写配置", status: "done" },
      { key: "auth", label: "完成授权", status: "current" },
      { key: "recheck", label: "重新检查", status: "pending" },
      { key: "binding", label: "启用工具", status: "pending" },
    ]);

    expect(
      buildSetupSteps({
        installationState: "ready",
        healthState: "ok",
        missingFields: [],
        nextAction: "none",
      })
    ).toEqual([
      { key: "config", label: "填写配置", status: "done" },
      { key: "auth", label: "完成授权", status: "done" },
      { key: "recheck", label: "重新检查", status: "done" },
      { key: "binding", label: "启用工具", status: "current" },
    ]);
  });

  it("prefers setup action metadata when building the primary action", () => {
    expect(
      readPrimaryAction({
        installationState: "needs_auth",
        healthState: "reauth_required",
        missingFields: [],
        nextAction: "open_oauth",
        actionLabel: "去钉钉授权",
        actionUrl: "https://example.com/oauth",
      })
    ).toEqual({
      label: "去钉钉授权",
      href: "https://example.com/oauth",
      kind: "link",
    });

    expect(
      readPrimaryAction({
        installationState: "needs_config",
        healthState: "unknown",
        missingFields: ["clientId"],
        nextAction: "fill_config",
      })
    ).toEqual({
      label: "保存配置",
      kind: "save",
    });

    expect(
      readPrimaryAction({
        installationState: "error",
        healthState: "error",
        missingFields: [],
        nextAction: "recheck",
      })
    ).toEqual({
      label: "重新检查",
      kind: "recheck",
    });
  });

  it("expands relative setup action links with org and return-to context", () => {
    expect(
      resolvePrimaryActionHref("/console/managed-integrations/external_messaging/callback", {
        orgId: "org_1",
        employeeId: "employee_1",
        integrationKey: "external_messaging",
      })
    ).toContain(
      "/console/managed-integrations/external_messaging/callback?orgId=org_1&returnTo=%2Fconsole%2Fdigital-employees%2Femployee_1&state="
    );

    expect(
      resolvePrimaryActionHref("https://example.com/oauth/start", {
        orgId: "org_1",
        employeeId: "employee_1",
        integrationKey: "external_messaging",
      })
    ).toContain(
      "https://example.com/oauth/start?orgId=org_1&returnTo=%2Fconsole%2Fdigital-employees%2Femployee_1&state="
    );

    expect(
      resolvePrimaryActionHref("/console/managed-integrations/external_messaging/callback", {
        orgId: "org_1",
        returnTo: "/console/org-account/managed-integrations",
        integrationKey: "external_messaging",
      })
    ).toContain(
      "/console/managed-integrations/external_messaging/callback?orgId=org_1&returnTo=%2Fconsole%2Forg-account%2Fmanaged-integrations&state="
    );
  });

  it("only allows bindings when installation is ready and healthy", () => {
    expect(
      isBindingAvailable({
        installationState: "ready",
        healthState: "ok",
        missingFields: [],
        nextAction: "none",
      })
    ).toBe(true);

    expect(
      isBindingAvailable({
        installationState: "needs_config",
        healthState: "error",
        missingFields: ["clientSecret"],
        nextAction: "fill_config",
      })
    ).toBe(false);
  });

  it("summarizes binding status for disabled, draft-only, and execute states", () => {
    expect(readBindingSummary(undefined)).toBe("未启用");
    expect(
      readBindingSummary({
        id: "binding_1",
        employeeId: "employee_1",
        installationId: "install_1",
        toolKey: "external.message.send",
        status: "enabled",
        executionPolicy: "draft_only",
        triggerPolicy: "runtime_allowed",
      })
    ).toBe("仅草稿");
    expect(
      readBindingSummary({
        id: "binding_2",
        employeeId: "employee_1",
        installationId: "install_1",
        toolKey: "external.message.send",
        status: "enabled",
        executionPolicy: "allow_execute",
        triggerPolicy: "runtime_allowed",
      })
    ).toBe("已启用执行");
  });

  it("treats employee service bindings as enabled only when explicitly enabled", () => {
    expect(isEmployeeServiceBindingEnabled(undefined)).toBe(false);
    expect(
      isEmployeeServiceBindingEnabled({
        id: "svc_binding_1",
        employeeId: "employee_1",
        orgId: "org_1",
        integrationKey: "external_messaging",
        status: "enabled",
      })
    ).toBe(true);
    expect(
      isEmployeeServiceBindingEnabled({
        id: "svc_binding_1",
        employeeId: "employee_1",
        orgId: "org_1",
        integrationKey: "external_messaging",
        status: "disabled",
      })
    ).toBe(false);
  });

  it("keeps tools collapsed by default unless explicitly expanded or selected", () => {
    expect(
      shouldExpandManagedIntegrationTools({
        integrationKey: "external_messaging",
        expanded: false,
      })
    ).toBe(false);
    expect(
      shouldExpandManagedIntegrationTools({
        integrationKey: "external_messaging",
        expanded: true,
      })
    ).toBe(true);
    expect(
      shouldExpandManagedIntegrationTools({
        integrationKey: "external_messaging",
        expanded: false,
        selectedIntegrationKey: "external_messaging",
        selectedToolKey: "external.message.send",
      })
    ).toBe(true);
  });

  it("builds a selection guidance message for focused integration tools", () => {
    expect(
      readManagedIntegrationSelectionGuidance({
        selectedIntegrationKey: "external_messaging",
        selectedToolKey: "external.message.send",
        integrationKey: "external_messaging",
      })
    ).toBe("当前正在引导启用 external.message.send，请先完成集成配置和授权，再选择执行策略。");

    expect(
      readManagedIntegrationSelectionGuidance({
        selectedIntegrationKey: "another_integration",
        selectedToolKey: "external.message.send",
        integrationKey: "external_messaging",
      })
    ).toBeNull();
  });

  it("hides platform-managed service fields and only exposes org-managed config inputs", () => {
    expect(
      readManagedIntegrationConfigFields([
        { key: "endpoint", label: "服务地址", type: "url", required: true },
        { key: "clientId", label: "Client ID", type: "text", required: true },
        { key: "clientSecret", label: "Client Secret", type: "secret", required: true },
        { key: "authorizationCode", label: "授权码", type: "secret", required: false },
      ])
    ).toEqual([
      { key: "clientId", label: "Client ID", type: "text", required: true },
      { key: "clientSecret", label: "Client Secret", type: "secret", required: true },
      { key: "authorizationCode", label: "授权码", type: "secret", required: false },
    ]);
  });

  it("collapses ready integration config unless the form is dirty or manually expanded", () => {
    expect(
      shouldExpandManagedIntegrationConfig(
        {
          installationState: "ready",
          healthState: "ok",
          missingFields: [],
          nextAction: "none",
        },
        false,
        false
      )
    ).toBe(false);

    expect(
      shouldExpandManagedIntegrationConfig(
        {
          installationState: "ready",
          healthState: "ok",
          missingFields: [],
          nextAction: "none",
        },
        true,
        false
      )
    ).toBe(true);

    expect(
      shouldExpandManagedIntegrationConfig(
        {
          installationState: "ready",
          healthState: "ok",
          missingFields: [],
          nextAction: "none",
        },
        false,
        true
      )
    ).toBe(true);

    expect(
      shouldExpandManagedIntegrationConfig(
        {
          installationState: "needs_config",
          healthState: "unknown",
          missingFields: ["appSecret"],
          nextAction: "fill_config",
        },
        false,
        false
      )
    ).toBe(true);
  });

  it("builds a compact config summary for ready integrations", () => {
    expect(
      readManagedIntegrationConfigSummary(
        [
          { key: "appKey", label: "App Key", type: "text", required: true },
          { key: "appSecret", label: "App Secret", type: "secret", required: true },
          { key: "agentId", label: "Agent ID", type: "text", required: true },
        ],
        {
          appKey: "ding-app-key",
          appSecret: "ding-secret",
          agentId: "100001",
        }
      )
    ).toBe("已填写 3 / 3 项企业配置");
  });


});
