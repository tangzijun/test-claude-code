export type ManagedIntegrationSetupField = {
  key: string;
  label: string;
  type: "text" | "secret" | "url" | "select";
  required: boolean;
};

export type ManagedIntegrationSetupSchema = {
  fields: ManagedIntegrationSetupField[];
};

export type ManagedIntegrationSetupStatus = {
  installationState: "not_started" | "needs_config" | "needs_auth" | "ready" | "error";
  healthState: "unknown" | "ok" | "reauth_required" | "error";
  missingFields: string[];
  nextAction: "fill_config" | "open_oauth" | "recheck" | "none";
  actionLabel?: string;
  actionUrl?: string | null;
};

export type ManagedIntegrationValidationResult = {
  valid: boolean;
  healthState: "ok" | "reauth_required" | "error";
  grantedScopes: string[];
  errors: Array<{
    field: string;
    message: string;
  }>;
};

export type ManagedIntegrationDescriptor = {
  integrationKey: string;
  displayName: string;
  integrationMode: "managed";
  installExperience: "guided";
  providerKind: "mcp";
  authMode: "oauth" | "app" | "webhook" | "service_account";
};

export type ManagedIntegrationContract = {
  describe(): ManagedIntegrationDescriptor;
  getSetupSchema(): ManagedIntegrationSetupSchema;
  getSetupStatus(input: {
    installation: {
      config: Record<string, unknown>;
      capabilityScope: string[];
      healthState: "ok" | "reauth_required" | "error";
      status: "active" | "disabled" | "error";
      lastError: string | null;
    } | null;
  }): ManagedIntegrationSetupStatus;
  validateSetup(config: Record<string, unknown>): ManagedIntegrationValidationResult;
};

export function defineManagedIntegrationContract(
  contract: ManagedIntegrationContract
): ManagedIntegrationContract {
  return contract;
}

const registeredManagedIntegrationContracts = new Map<string, ManagedIntegrationContract>();

export function registerManagedIntegrationContract(contract: ManagedIntegrationContract) {
  registeredManagedIntegrationContracts.set(contract.describe().integrationKey, contract);
}

export function resetManagedIntegrationContracts() {
  registeredManagedIntegrationContracts.clear();
}

export function findManagedIntegrationContract(integrationKey: string) {
  return registeredManagedIntegrationContracts.get(integrationKey) ?? null;
}

export function listManagedIntegrationContracts() {
  return [...registeredManagedIntegrationContracts.values()];
}
