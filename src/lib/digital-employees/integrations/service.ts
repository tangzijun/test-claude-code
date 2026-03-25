import { and, desc, eq } from "drizzle-orm";

import { db } from "@/lib/db";
import { integrationInstallations, managedIntegrationsCatalog } from "@/lib/db/schema";
import { ensureManagedIntegrationBootstrap } from "@/lib/digital-employees/integrations/bootstrap";
import {
  findManagedIntegrationContract,
  type ManagedIntegrationContract,
  type ManagedIntegrationValidationResult,
} from "@/lib/digital-employees/integrations/contracts";
import {
  applyManagedIntegrationSetupThroughWrapper,
  completeManagedIntegrationAuthorizationThroughWrapper,
  getManagedIntegrationSetupSchemaFromWrapper,
  getManagedIntegrationSetupStatusFromWrapper,
  getManagedIntegrationToolsFromWrapper,
  recheckManagedIntegrationThroughWrapper,
} from "@/lib/digital-employees/integrations/wrapper-client";
import {
  findDigitalEmployeeMarketplaceIntegration,
  listDigitalEmployeeMarketplaceIntegrations,
} from "@/lib/digital-employees/tools/marketplace";
import { listDigitalEmployeeToolDefinitionsForIntegration } from "@/lib/digital-employees/tools/registry";
import { normalizeIntegrationInstallationRow } from "@/lib/digital-employees/tool-governance";
import type { DigitalEmployeeToolDefinition } from "@/lib/digital-employees/tools/registry";

type ManagedIntegrationCatalogRow = {
  id: string;
  integrationKey: string;
  displayName: string;
  description: string;
  endpoint: string;
  integrationMode: string;
  providerKind: string;
  installExperience: string;
  status: string;
  categories: unknown;
  toolsSummary: unknown;
  isOfficial: boolean;
  createdAt: Date;
  updatedAt: Date;
};

function coerceJsonStringArray(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function normalizeManagedIntegrationCatalogRow(row: ManagedIntegrationCatalogRow) {
  return {
    id: row.id,
    integrationKey: row.integrationKey,
    displayName: row.displayName,
    description: row.description,
    endpoint: row.endpoint,
    integrationMode: row.integrationMode as "managed" | "direct_mcp",
    providerKind: row.providerKind as "mcp" | "platform",
    installExperience: row.installExperience as "guided" | "manual",
    status: row.status as "active" | "coming_soon" | "disabled",
    categories: coerceJsonStringArray(row.categories),
    toolsSummary: coerceJsonStringArray(row.toolsSummary),
    isOfficial: row.isOfficial,
  };
}

function readManagedIntegrationCatalogEndpoint(
  integration:
    | ReturnType<typeof normalizeManagedIntegrationCatalogRow>
    | ReturnType<typeof listDigitalEmployeeMarketplaceIntegrations>[number]
) {
  return "endpoint" in integration && typeof integration.endpoint === "string"
    ? integration.endpoint
    : null;
}

function mapWrapperToolSummary(input: {
  integrationKey: string;
  tool: {
    toolKey: string;
    displayName: string;
    executionMode: "direct" | "draft_then_execute";
    kind: "deliver" | "read";
    riskLevel: "low" | "medium" | "high";
  };
}): DigitalEmployeeToolDefinition {
  return {
    toolKey: input.tool.toolKey,
    integrationKey: input.integrationKey,
    category: input.tool.kind === "deliver" ? "delivery_action" : "integration_query",
    providerType: "mcp",
    kind: input.tool.kind,
    sideEffectLevel: input.tool.kind === "deliver" ? "external" : "none",
    purpose: input.tool.displayName,
    riskLevel: input.tool.riskLevel,
    mode: input.tool.executionMode === "direct" ? "read" : "draft_then_execute",
    executionMode: input.tool.executionMode,
    supportsImmediateExecution: true,
    producesRunAudit: true,
    whenToUse:
      input.tool.kind === "deliver"
        ? `当需要执行${input.tool.displayName}时`
        : `当需要查询${input.tool.displayName}时`,
    doNotClaim:
      input.tool.kind === "deliver"
        ? "在系统确认前不要声称外部动作已完成"
        : "不要把查询结果说成已完成外部动作",
  };
}

export async function listManagedIntegrationInstallationsForOrg(orgId: string) {
  await ensureManagedIntegrationBootstrap();

  const catalogRows = await db
    .select()
    .from(managedIntegrationsCatalog)
    .orderBy(desc(managedIntegrationsCatalog.updatedAt));

  const installationRows = await db
    .select()
    .from(integrationInstallations)
    .where(eq(integrationInstallations.orgId, orgId))
    .orderBy(desc(integrationInstallations.updatedAt));

  const installationByKey = new Map(
    installationRows.map((row) => {
      const normalized = normalizeIntegrationInstallationRow(row);
      return [normalized.integrationKey, normalized] as const;
    })
  );

  const catalogIntegrations = catalogRows.map((row) =>
    normalizeManagedIntegrationCatalogRow(row as ManagedIntegrationCatalogRow)
  );

  const results = await Promise.all(
    catalogIntegrations.map(async (integration) => {
      const contract = findManagedIntegrationContract(integration.integrationKey);
      if (!contract) {
        return null;
      }

      const installation = installationByKey.get(integration.integrationKey) ?? null;
      const endpoint = readManagedIntegrationCatalogEndpoint(integration);
      const [remoteSchema, remoteSetupStatus, remoteTools] = endpoint
        ? await Promise.all([
            getManagedIntegrationSetupSchemaFromWrapper(endpoint).catch(() => null),
            getManagedIntegrationSetupStatusFromWrapper(endpoint).catch(() => null),
            getManagedIntegrationToolsFromWrapper(endpoint).catch(() => null),
          ])
        : [null, null, null];

      return {
        integration,
        descriptor: contract.describe(),
        tools: remoteTools
          ? remoteTools.map((tool) =>
              mapWrapperToolSummary({
                integrationKey: integration.integrationKey,
                tool,
              })
            )
          : listDigitalEmployeeToolDefinitionsForIntegration(integration.integrationKey),
        setupSchema: remoteSchema
          ? remoteSchema
          : contract.getSetupSchema(),
        setupStatus:
          remoteSetupStatus ??
          contract.getSetupStatus({
            installation: installation
              ? {
                  config: installation.config,
                  capabilityScope: installation.capabilityScope,
                  healthState: installation.healthState,
                  status: installation.status,
                  lastError: installation.lastError,
                }
              : null,
          }),
        installation,
      };
    })
  );

  return results
    .filter((value): value is NonNullable<typeof value> => value !== null);
}

export async function getManagedIntegrationInstallationForOrg(input: {
  orgId: string;
  integrationKey: string;
}) {
  const integrations = await listManagedIntegrationInstallationsForOrg(input.orgId);

  return (
    integrations.find(
      (integration) => integration.integration.integrationKey === input.integrationKey
    ) ?? null
  );
}

export async function saveManagedIntegrationInstallation(input: {
  orgId: string;
  integrationKey: string;
  authMode: "oauth" | "app" | "webhook" | "service_account";
  config: Record<string, unknown>;
  installedBy: string | null;
}) {
  await ensureManagedIntegrationBootstrap();

  const integration = findDigitalEmployeeMarketplaceIntegration(input.integrationKey);
  if (!integration || integration.integrationMode !== "managed") {
    throw new Error(`managed integration "${input.integrationKey}" is not registered`);
  }

  const contract = findManagedIntegrationContract(input.integrationKey);
  if (!contract) {
    throw new Error(`managed integration contract "${input.integrationKey}" is not registered`);
  }

  const [catalogRow] = await db
    .select()
    .from(managedIntegrationsCatalog)
    .where(eq(managedIntegrationsCatalog.integrationKey, input.integrationKey));

  const endpoint = catalogRow ? normalizeManagedIntegrationCatalogRow(catalogRow as ManagedIntegrationCatalogRow).endpoint : null;

  const validation = endpoint
    ? (
        await applyManagedIntegrationSetupThroughWrapper({
          endpoint,
          config: input.config,
        })
      ).validation
    : contract.validateSetup(input.config);
  const persistedStatus = validation.valid ? "active" : "error";

  await db
    .insert(integrationInstallations)
    .values({
      orgId: input.orgId,
      integrationKey: input.integrationKey,
      authMode: input.authMode,
      config: input.config,
      capabilityScope: validation.grantedScopes,
      healthState: validation.healthState,
      status: persistedStatus,
      lastError: validation.errors[0]?.message ?? null,
      installedBy: input.installedBy,
    })
    .onDuplicateKeyUpdate({
      set: {
        authMode: input.authMode,
        config: input.config,
        capabilityScope: validation.grantedScopes,
        healthState: validation.healthState,
        status: persistedStatus,
        lastError: validation.errors[0]?.message ?? null,
        installedBy: input.installedBy,
        updatedAt: new Date(),
      },
    });

  return {
    validation,
  };
}

export async function recheckManagedIntegrationInstallation(input: {
  orgId: string;
  integrationKey: string;
}) {
  await ensureManagedIntegrationBootstrap();

  const integration = findDigitalEmployeeMarketplaceIntegration(input.integrationKey);
  if (!integration || integration.integrationMode !== "managed") {
    throw new Error(`managed integration "${input.integrationKey}" is not registered`);
  }

  const contract = findManagedIntegrationContract(input.integrationKey);
  if (!contract) {
    throw new Error(`managed integration contract "${input.integrationKey}" is not registered`);
  }

  const [catalogRow] = await db
    .select()
    .from(managedIntegrationsCatalog)
    .where(eq(managedIntegrationsCatalog.integrationKey, input.integrationKey));

  const endpoint = catalogRow ? normalizeManagedIntegrationCatalogRow(catalogRow as ManagedIntegrationCatalogRow).endpoint : null;

  const [installationRow] = await db
    .select()
    .from(integrationInstallations)
    .where(
      and(
        eq(integrationInstallations.orgId, input.orgId),
        eq(integrationInstallations.integrationKey, input.integrationKey)
      )
    );

  if (!installationRow) {
    throw new Error(`managed integration "${input.integrationKey}" is not installed`);
  }

  const installation = normalizeIntegrationInstallationRow(installationRow);
  const remoteResult = endpoint
    ? await recheckManagedIntegrationThroughWrapper({ endpoint })
    : null;
  const validation = remoteResult?.validation ?? contract.validateSetup(installation.config);
  const persistedStatus = validation.valid ? "active" : "error";

  await db
    .insert(integrationInstallations)
    .values({
      orgId: installation.orgId,
      integrationKey: installation.integrationKey,
      authMode: installation.authMode,
      config: installation.config,
      capabilityScope: validation.grantedScopes,
      healthState: validation.healthState,
      status: persistedStatus,
      lastError: validation.errors[0]?.message ?? null,
      installedBy: installation.installedBy,
    })
    .onDuplicateKeyUpdate({
      set: {
        capabilityScope: validation.grantedScopes,
        healthState: validation.healthState,
        status: persistedStatus,
        lastError: validation.errors[0]?.message ?? null,
        updatedAt: new Date(),
      },
    });

  return {
    validation,
    setupStatus: remoteResult?.setupStatus ?? contract.getSetupStatus({
      installation: {
        config: installation.config,
        capabilityScope: validation.grantedScopes,
        healthState: validation.healthState,
        status: persistedStatus,
        lastError: validation.errors[0]?.message ?? null,
      },
    }),
  };
}

export async function completeManagedIntegrationAuthorization(input: {
  orgId: string;
  integrationKey: string;
  authorizationCode: string;
}) {
  await ensureManagedIntegrationBootstrap();

  const integration = findDigitalEmployeeMarketplaceIntegration(input.integrationKey);
  if (!integration || integration.integrationMode !== "managed") {
    throw new Error(`managed integration "${input.integrationKey}" is not registered`);
  }

  const contract = findManagedIntegrationContract(input.integrationKey);
  if (!contract) {
    throw new Error(`managed integration contract "${input.integrationKey}" is not registered`);
  }

  const [catalogRow] = await db
    .select()
    .from(managedIntegrationsCatalog)
    .where(eq(managedIntegrationsCatalog.integrationKey, input.integrationKey));

  const endpoint = catalogRow ? normalizeManagedIntegrationCatalogRow(catalogRow as ManagedIntegrationCatalogRow).endpoint : null;

  const [installationRow] = await db
    .select()
    .from(integrationInstallations)
    .where(
      and(
        eq(integrationInstallations.orgId, input.orgId),
        eq(integrationInstallations.integrationKey, input.integrationKey)
      )
    );

  if (!installationRow) {
    throw new Error(`managed integration "${input.integrationKey}" is not installed`);
  }

  const installation = normalizeIntegrationInstallationRow(installationRow);
  const nextConfig = {
    ...installation.config,
    authorizationCode: input.authorizationCode,
  };
  const remoteResult = endpoint
    ? await completeManagedIntegrationAuthorizationThroughWrapper({
        endpoint,
        authorizationCode: input.authorizationCode,
      })
    : null;
  const validation = remoteResult?.validation ?? contract.validateSetup(nextConfig);
  const persistedStatus = validation.valid ? "active" : "error";

  await db
    .insert(integrationInstallations)
    .values({
      orgId: installation.orgId,
      integrationKey: installation.integrationKey,
      authMode: installation.authMode,
      config: nextConfig,
      capabilityScope: validation.grantedScopes,
      healthState: validation.healthState,
      status: persistedStatus,
      lastError: validation.errors[0]?.message ?? null,
      installedBy: installation.installedBy,
    })
    .onDuplicateKeyUpdate({
      set: {
        config: nextConfig,
        capabilityScope: validation.grantedScopes,
        healthState: validation.healthState,
        status: persistedStatus,
        lastError: validation.errors[0]?.message ?? null,
        updatedAt: new Date(),
      },
    });

  return {
    validation,
    setupStatus: remoteResult?.setupStatus ?? contract.getSetupStatus({
      installation: {
        config: nextConfig,
        capabilityScope: validation.grantedScopes,
        healthState: validation.healthState,
        status: persistedStatus,
        lastError: validation.errors[0]?.message ?? null,
      },
    }),
  };
}

export type SaveManagedIntegrationInstallationResult = {
  validation: ManagedIntegrationValidationResult;
};

export type RecheckManagedIntegrationInstallationResult = {
  validation: ManagedIntegrationValidationResult;
  setupStatus: ReturnType<ManagedIntegrationContract["getSetupStatus"]>;
};

export type CompleteManagedIntegrationAuthorizationResult = {
  validation: ManagedIntegrationValidationResult;
  setupStatus: ReturnType<ManagedIntegrationContract["getSetupStatus"]>;
};
