import { coerceJsonRecord, coerceJsonStringArray } from "@/lib/digital-employees/service";

export type IntegrationInstallationStatus = "active" | "disabled" | "error";
export type IntegrationInstallationAuthMode =
  | "oauth"
  | "app"
  | "webhook"
  | "service_account";
export type IntegrationInstallationHealthState = "ok" | "reauth_required" | "error";

export type DigitalEmployeeToolBindingStatus = "enabled" | "disabled";
export type DigitalEmployeeToolExecutionPolicy = "draft_only" | "allow_execute";
export type DigitalEmployeeToolTriggerPolicy = "admin_only" | "runtime_allowed";

type IntegrationInstallationRow = {
  id: string;
  orgId: string;
  integrationKey: string;
  status: string;
  authMode: string;
  config: unknown;
  capabilityScope: unknown;
  healthState: string;
  lastError: string | null;
  installedBy: string | null;
  installedAt: Date;
  updatedAt: Date;
};

type DigitalEmployeeToolBindingRow = {
  id: string;
  employeeId: string;
  orgId: string;
  installationId: string;
  toolKey: string;
  status: string;
  executionPolicy: string;
  triggerPolicy: string;
  createdBy: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export function normalizeIntegrationInstallationRow(row: IntegrationInstallationRow) {
  return {
    id: row.id,
    orgId: row.orgId,
    integrationKey: row.integrationKey,
    status: row.status as IntegrationInstallationStatus,
    authMode: row.authMode as IntegrationInstallationAuthMode,
    config: coerceJsonRecord(row.config),
    capabilityScope: coerceJsonStringArray(row.capabilityScope),
    healthState: row.healthState as IntegrationInstallationHealthState,
    lastError: row.lastError,
    installedBy: row.installedBy,
    installedAt: row.installedAt,
    updatedAt: row.updatedAt,
  };
}

export function normalizeDigitalEmployeeToolBindingRow(row: DigitalEmployeeToolBindingRow) {
  return {
    id: row.id,
    employeeId: row.employeeId,
    orgId: row.orgId,
    installationId: row.installationId,
    toolKey: row.toolKey,
    status: row.status as DigitalEmployeeToolBindingStatus,
    executionPolicy: row.executionPolicy as DigitalEmployeeToolExecutionPolicy,
    triggerPolicy: row.triggerPolicy as DigitalEmployeeToolTriggerPolicy,
    createdBy: row.createdBy,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

type NormalizedIntegrationInstallation = ReturnType<typeof normalizeIntegrationInstallationRow>;
type NormalizedDigitalEmployeeToolBinding = ReturnType<
  typeof normalizeDigitalEmployeeToolBindingRow
>;

export function resolveDigitalEmployeeToolEligibility(input: {
  installation: NormalizedIntegrationInstallation | null;
  binding: NormalizedDigitalEmployeeToolBinding | null;
}) {
  if (!input.installation) {
    return {
      status: "forbidden" as const,
      reason: "integration is not installed",
    };
  }

  if (input.installation.status !== "active") {
    return {
      status: "forbidden" as const,
      reason: "integration is not active",
    };
  }

  if (input.installation.healthState === "reauth_required") {
    return {
      status: "forbidden" as const,
      reason: "integration requires reauthorization",
    };
  }

  if (input.installation.healthState === "error") {
    return {
      status: "forbidden" as const,
      reason: "integration is unhealthy",
    };
  }

  if (!input.binding || input.binding.status !== "enabled") {
    return {
      status: "forbidden" as const,
      reason: "tool is not enabled for this employee",
    };
  }

  if (input.binding.executionPolicy === "draft_only") {
    return {
      status: "draft_only" as const,
      installationId: input.installation.id,
    };
  }

  return {
    status: "allow_execute" as const,
    installationId: input.installation.id,
  };
}
