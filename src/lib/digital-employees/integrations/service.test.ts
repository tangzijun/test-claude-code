import { afterEach, beforeEach, describe, expect, it, mock } from "bun:test";

import {
  defineManagedIntegrationContract,
  registerManagedIntegrationContract,
  resetManagedIntegrationContracts,
} from "@/lib/digital-employees/integrations/contracts";
import { resetManagedIntegrationBootstrap } from "@/lib/digital-employees/integrations/bootstrap";
import {
  registerDigitalEmployeeMarketplaceIntegration,
  resetDigitalEmployeeMarketplaceIntegrations,
} from "@/lib/digital-employees/tools/marketplace";
import {
  registerDigitalEmployeeExternalToolDefinition,
  resetDigitalEmployeeExternalToolDefinitions,
} from "@/lib/digital-employees/tools/registry";

const selectResults: unknown[][] = [];
const insertedValues: unknown[] = [];
const duplicateUpdateValues: unknown[] = [];

const select = mock(() => {
  const result = selectResults.shift() ?? [];
  const chain = {
    from: mock(() => chain),
    where: mock(() => chain),
    orderBy: mock(async () => result),
    then: (resolve: (value: unknown[]) => unknown) => Promise.resolve(resolve(result)),
  };

  return chain;
});

const insert = mock(() => ({
  values: mock((payload: unknown) => {
    insertedValues.push(payload);

    return {
      onDuplicateKeyUpdate: mock((payload: unknown) => {
        duplicateUpdateValues.push(payload);
        return Promise.resolve();
      }),
    };
  }),
}));

const db = {
  insert,
  select,
};

const getManagedIntegrationSetupSchemaFromWrapper = mock(async () => ({
  fields: [{ key: "appKey", label: "App Key", type: "text", required: true }],
}));
const getManagedIntegrationSetupStatusFromWrapper = mock(async () => ({
  installationState: "needs_auth",
  healthState: "reauth_required",
  missingFields: [],
  nextAction: "open_oauth",
  actionLabel: "前往外部消息平台授权",
  actionUrl: "https://wrapper.example.com/oauth/start",
}));
const getManagedIntegrationToolsFromWrapper = mock(async () => [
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
const applyManagedIntegrationSetupThroughWrapper = mock(async () => ({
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
}));
const recheckManagedIntegrationThroughWrapper = mock(async () => ({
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
}));
const completeManagedIntegrationAuthorizationThroughWrapper = mock(async () => ({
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
}));

mock.module("@/lib/db", () => ({
  db,
}));

mock.module("@/lib/digital-employees/integrations/wrapper-client", () => ({
  getManagedIntegrationSetupSchemaFromWrapper,
  getManagedIntegrationSetupStatusFromWrapper,
  getManagedIntegrationToolsFromWrapper,
  applyManagedIntegrationSetupThroughWrapper,
  recheckManagedIntegrationThroughWrapper,
  completeManagedIntegrationAuthorizationThroughWrapper,
}));

const serviceModulePromise = import("@/lib/digital-employees/integrations/service");

function buildCatalogRow() {
  return {
    id: "catalog_1",
    integrationKey: "external_messaging",
    displayName: "外部消息集成",
    description: "连接外部消息工具。",
    endpoint: "https://wrapper.example.com",
    integrationMode: "managed",
    providerKind: "mcp",
    installExperience: "guided",
    status: "active",
    categories: ["messaging"],
    toolsSummary: ["发送外部消息"],
    isOfficial: true,
    createdAt: new Date("2026-03-21T00:00:00.000Z"),
    updatedAt: new Date("2026-03-21T00:00:00.000Z"),
  };
}

describe("managed integration service", () => {
  beforeEach(() => {
    selectResults.length = 0;
    insertedValues.length = 0;
    duplicateUpdateValues.length = 0;
    getManagedIntegrationSetupSchemaFromWrapper.mockClear();
    getManagedIntegrationSetupStatusFromWrapper.mockClear();
    getManagedIntegrationToolsFromWrapper.mockClear();
    applyManagedIntegrationSetupThroughWrapper.mockClear();
    recheckManagedIntegrationThroughWrapper.mockClear();
    completeManagedIntegrationAuthorizationThroughWrapper.mockClear();
    resetManagedIntegrationContracts();
    resetManagedIntegrationBootstrap();
    resetDigitalEmployeeMarketplaceIntegrations();
    resetDigitalEmployeeExternalToolDefinitions();

    registerDigitalEmployeeMarketplaceIntegration({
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
    });

    registerManagedIntegrationContract(
      defineManagedIntegrationContract({
        describe() {
          return {
            integrationKey: "external_messaging",
            displayName: "外部消息集成",
            integrationMode: "managed",
            installExperience: "guided",
            providerKind: "mcp",
            authMode: "oauth",
          };
        },
        getSetupSchema() {
          return {
            fields: [
              { key: "clientId", label: "Client ID", type: "text", required: true },
              { key: "clientSecret", label: "Client Secret", type: "secret", required: true },
            ],
          };
        },
        getSetupStatus(input) {
          if (!input.installation) {
            return {
              installationState: "not_started",
              healthState: "unknown",
              missingFields: ["clientId", "clientSecret"],
              nextAction: "fill_config",
            };
          }

          if (input.installation.healthState === "reauth_required") {
            return {
              installationState: "needs_auth",
              healthState: "reauth_required",
              missingFields: [],
              nextAction: "open_oauth",
              actionLabel: "前往外部消息平台授权",
              actionUrl: "https://example.com/oauth/external-messaging",
            };
          }

          return {
            installationState: input.installation.healthState === "ok" ? "ready" : "needs_config",
            healthState: input.installation.healthState,
            missingFields: input.installation.healthState === "ok" ? [] : ["clientSecret"],
            nextAction: input.installation.healthState === "ok" ? "none" : "fill_config",
          };
        },
        validateSetup(config) {
          const valid = Boolean(config.clientId && config.clientSecret);

          return {
            valid,
            healthState: valid ? "ok" : "error",
            grantedScopes: valid ? ["external.message.send"] : [],
            errors: valid ? [] : [{ field: "clientSecret", message: "缺少必填配置项" }],
          };
        },
      })
    );

    registerDigitalEmployeeExternalToolDefinition({
      toolKey: "external.message.send",
      integrationKey: "external_messaging",
      category: "delivery_action",
      providerType: "mcp",
      kind: "deliver",
      sideEffectLevel: "external",
      purpose: "发送外部消息",
      riskLevel: "high",
      mode: "draft_then_execute",
      executionMode: "draft_then_execute",
      supportsImmediateExecution: true,
      producesRunAudit: true,
      whenToUse: "需要向明确对象发送外部通知时",
      doNotClaim: "在系统确认前不要声称外部消息已发送",
    });
  });

  afterEach(() => {
    select.mockClear();
    insert.mockClear();
    getManagedIntegrationSetupSchemaFromWrapper.mockClear();
    getManagedIntegrationSetupStatusFromWrapper.mockClear();
    getManagedIntegrationToolsFromWrapper.mockClear();
    applyManagedIntegrationSetupThroughWrapper.mockClear();
    recheckManagedIntegrationThroughWrapper.mockClear();
    completeManagedIntegrationAuthorizationThroughWrapper.mockClear();
    resetManagedIntegrationContracts();
    resetManagedIntegrationBootstrap();
    resetDigitalEmployeeMarketplaceIntegrations();
    resetDigitalEmployeeExternalToolDefinitions();
  });

  it("lists managed integrations with installation snapshots and setup state", async () => {
    selectResults.push([buildCatalogRow()]);
    selectResults.push([
      {
        id: "install_1",
        orgId: "org_1",
        integrationKey: "external_messaging",
        status: "active",
        authMode: "oauth",
        config: { clientId: "client_1", clientSecret: "secret_1" },
        capabilityScope: ["external.message.send"],
        healthState: "ok",
        lastError: null,
        installedBy: "user_1",
        installedAt: new Date("2026-03-21T00:00:00.000Z"),
        updatedAt: new Date("2026-03-21T00:00:00.000Z"),
      },
      {
        id: "install_2",
        orgId: "org_1",
        integrationKey: "external_messaging",
        status: "error",
        authMode: "oauth",
        config: { clientId: "client_1", clientSecret: "secret_1" },
        capabilityScope: [],
        healthState: "reauth_required",
        lastError: "授权已过期",
        installedBy: "user_1",
        installedAt: new Date("2026-03-21T01:00:00.000Z"),
        updatedAt: new Date("2026-03-21T01:00:00.000Z"),
      },
    ]);

    const { listManagedIntegrationInstallationsForOrg } = await serviceModulePromise;
    const result = await listManagedIntegrationInstallationsForOrg("org_1");

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      integration: expect.objectContaining({
        integrationKey: "external_messaging",
        displayName: "外部消息集成",
        endpoint: "https://wrapper.example.com",
      }),
      descriptor: expect.objectContaining({
        authMode: "oauth",
        integrationKey: "external_messaging",
      }),
      setupStatus: {
        installationState: "needs_auth",
        healthState: "reauth_required",
        missingFields: [],
        nextAction: "open_oauth",
        actionLabel: "前往外部消息平台授权",
        actionUrl: "https://wrapper.example.com/oauth/start",
      },
      installation: expect.objectContaining({
        id: "install_2",
        integrationKey: "external_messaging",
        capabilityScope: [],
      }),
    });
    expect(result[0]?.setupSchema.fields).toEqual([expect.objectContaining({ key: "appKey" })]);
    expect(result[0]?.tools).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          toolKey: "wrapper.message.send",
          integrationKey: "external_messaging",
        }),
      ])
    );
  });

  it("returns an empty list when the managed integration catalog is empty", async () => {
    const previousEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = "development";
    resetManagedIntegrationContracts();
    resetDigitalEmployeeMarketplaceIntegrations();
    resetDigitalEmployeeExternalToolDefinitions();
    selectResults.push([]);
    selectResults.push([]);

    const { listManagedIntegrationInstallationsForOrg } = await serviceModulePromise;
    const result = await listManagedIntegrationInstallationsForOrg("org_1");

    expect(result).toEqual([]);

    process.env.NODE_ENV = previousEnv;
  });

  it("prefers the remote auth action when a wrapper endpoint has already been configured", async () => {
    const previousEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = "development";
    resetManagedIntegrationContracts();
    resetDigitalEmployeeMarketplaceIntegrations();
    resetDigitalEmployeeExternalToolDefinitions();
    selectResults.push([buildCatalogRow()]);
    selectResults.push([
      {
        id: "install_1",
        orgId: "org_1",
        integrationKey: "external_messaging",
        status: "error",
        authMode: "oauth",
        config: {
          clientId: "client_1",
          clientSecret: "secret_1",
        },
        capabilityScope: [],
        healthState: "reauth_required",
        lastError: null,
        installedBy: "user_1",
        installedAt: new Date("2026-03-21T00:00:00.000Z"),
        updatedAt: new Date("2026-03-21T00:00:00.000Z"),
      },
    ]);

    const { listManagedIntegrationInstallationsForOrg } = await serviceModulePromise;
    const result = await listManagedIntegrationInstallationsForOrg("org_1");

    expect(result).toEqual([
      expect.objectContaining({
        setupStatus: expect.objectContaining({
          installationState: "needs_auth",
          nextAction: "open_oauth",
          actionUrl: "https://wrapper.example.com/oauth/start",
        }),
      }),
    ]);

    process.env.NODE_ENV = previousEnv;
  });

  it("upserts installation config using contract validation results", async () => {
    selectResults.push([buildCatalogRow()]);
    const { saveManagedIntegrationInstallation } = await serviceModulePromise;

    const result = await saveManagedIntegrationInstallation({
      orgId: "org_1",
      integrationKey: "external_messaging",
      authMode: "oauth",
      config: {
        clientId: "client_1",
        clientSecret: "secret_1",
      },
      installedBy: "user_1",
    });

    expect(result).toEqual({
      validation: {
        valid: true,
        healthState: "reauth_required",
        grantedScopes: [],
        errors: [],
      },
    });
    expect(insertedValues[0]).toEqual(
      expect.objectContaining({
        orgId: "org_1",
        integrationKey: "external_messaging",
        authMode: "oauth",
        config: {
          clientId: "client_1",
          clientSecret: "secret_1",
        },
        capabilityScope: [],
        healthState: "reauth_required",
        status: "active",
        installedBy: "user_1",
      })
    );
    expect(duplicateUpdateValues[0]).toEqual(
      expect.objectContaining({
        set: expect.objectContaining({
          config: {
            clientId: "client_1",
            clientSecret: "secret_1",
          },
          capabilityScope: [],
          healthState: "reauth_required",
          status: "active",
        }),
      })
    );
  });

  it("rechecks a managed integration installation using the persisted config", async () => {
    selectResults.push([buildCatalogRow()]);
    selectResults.push([
      {
        id: "install_1",
        orgId: "org_1",
        integrationKey: "external_messaging",
        status: "active",
        authMode: "oauth",
        config: { clientId: "client_1", clientSecret: "secret_1" },
        capabilityScope: ["external.message.send"],
        healthState: "ok",
        lastError: null,
        installedBy: "user_1",
        installedAt: new Date("2026-03-21T00:00:00.000Z"),
        updatedAt: new Date("2026-03-21T00:00:00.000Z"),
      },
    ]);

    const { recheckManagedIntegrationInstallation } = await serviceModulePromise;
    const result = await recheckManagedIntegrationInstallation({
      orgId: "org_1",
      integrationKey: "external_messaging",
    });

    expect(result).toEqual({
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
    expect(insertedValues[0]).toEqual(
      expect.objectContaining({
        orgId: "org_1",
        integrationKey: "external_messaging",
        authMode: "oauth",
        config: {
          clientId: "client_1",
          clientSecret: "secret_1",
        },
        capabilityScope: [],
        healthState: "reauth_required",
        status: "active",
      })
    );
  });

  it("completes managed integration authorization using the persisted config", async () => {
    selectResults.push([buildCatalogRow()]);
    selectResults.push([
      {
        id: "install_1",
        orgId: "org_1",
        integrationKey: "external_messaging",
        status: "active",
        authMode: "oauth",
        config: {
          clientId: "client_1",
          clientSecret: "secret_1",
        },
        capabilityScope: [],
        healthState: "reauth_required",
        lastError: null,
        installedBy: "user_1",
        installedAt: new Date("2026-03-21T00:00:00.000Z"),
        updatedAt: new Date("2026-03-21T00:00:00.000Z"),
      },
    ]);

    const { completeManagedIntegrationAuthorization } = await serviceModulePromise;
    const result = await completeManagedIntegrationAuthorization({
      orgId: "org_1",
      integrationKey: "external_messaging",
      authorizationCode: "authorized-via-console",
    });

    expect(result).toEqual({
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
    expect(insertedValues[0]).toEqual(
      expect.objectContaining({
        authMode: "oauth",
        orgId: "org_1",
        integrationKey: "external_messaging",
        config: {
          clientId: "client_1",
          clientSecret: "secret_1",
          authorizationCode: "authorized-via-console",
        },
        capabilityScope: ["message.send"],
        healthState: "ok",
        status: "active",
        installedBy: "user_1",
        lastError: null,
      })
    );
  });

  it("loads remote setup state and tools when a wrapper endpoint has already been configured", async () => {
    selectResults.push([buildCatalogRow()]);
    selectResults.push([
      {
        id: "install_1",
        orgId: "org_1",
        integrationKey: "external_messaging",
        status: "active",
        authMode: "oauth",
        config: {},
        capabilityScope: [],
        healthState: "reauth_required",
        lastError: null,
        installedBy: "user_1",
        installedAt: new Date("2026-03-21T00:00:00.000Z"),
        updatedAt: new Date("2026-03-21T00:00:00.000Z"),
      },
    ]);

    const { listManagedIntegrationInstallationsForOrg } = await serviceModulePromise;
    const result = await listManagedIntegrationInstallationsForOrg("org_1");

    expect(getManagedIntegrationSetupSchemaFromWrapper).toHaveBeenCalledWith(
      "https://wrapper.example.com"
    );
    expect(getManagedIntegrationSetupStatusFromWrapper).toHaveBeenCalledWith(
      "https://wrapper.example.com"
    );
    expect(getManagedIntegrationToolsFromWrapper).toHaveBeenCalledWith(
      "https://wrapper.example.com"
    );
    expect(result).toEqual([
      expect.objectContaining({
        tools: [
          expect.objectContaining({
            toolKey: "wrapper.message.send",
            integrationKey: "external_messaging",
            purpose: "发送外部消息",
          }),
          expect.objectContaining({
            toolKey: "wrapper.report.fetch",
            integrationKey: "external_messaging",
            purpose: "拉取外部日报",
          }),
        ],
        setupSchema: {
          fields: expect.arrayContaining([
            expect.objectContaining({ key: "appKey" }),
          ]),
        },
        setupStatus: {
          installationState: "needs_auth",
          healthState: "reauth_required",
          missingFields: [],
          nextAction: "open_oauth",
          actionLabel: "前往外部消息平台授权",
          actionUrl: "https://wrapper.example.com/oauth/start",
        },
      }),
    ]);
  });

  it("applies setup through a configured wrapper endpoint", async () => {
    selectResults.push([buildCatalogRow()]);
    const { saveManagedIntegrationInstallation } = await serviceModulePromise;

    const result = await saveManagedIntegrationInstallation({
      orgId: "org_1",
      integrationKey: "external_messaging",
      authMode: "oauth",
      config: {
        appKey: "ding-app-key",
        appSecret: "ding-secret",
        agentId: "100001",
      },
      installedBy: "user_1",
    });

    expect(applyManagedIntegrationSetupThroughWrapper).toHaveBeenCalledWith({
      endpoint: "https://wrapper.example.com",
      config: {
        appKey: "ding-app-key",
        appSecret: "ding-secret",
        agentId: "100001",
      },
    });
    expect(result).toEqual({
      validation: {
        valid: true,
        healthState: "reauth_required",
        grantedScopes: [],
        errors: [],
      },
    });
    expect(insertedValues[0]).toEqual(
      expect.objectContaining({
        config: {
          appKey: "ding-app-key",
          appSecret: "ding-secret",
          agentId: "100001",
        },
        healthState: "reauth_required",
        capabilityScope: [],
      })
    );
  });
});
