export type DigitalEmployeeMarketplaceIntegration = {
  integrationKey: string;
  displayName: string;
  description: string;
  integrationMode: "direct_mcp" | "managed";
  providerKind: "mcp" | "platform";
  installExperience: "manual" | "guided";
  status: "active" | "coming_soon" | "disabled";
  categories: string[];
  toolsSummary: string[];
  isOfficial: boolean;
};

const REGISTERED_DIGITAL_EMPLOYEE_MARKETPLACE_INTEGRATIONS = new Map<
  string,
  DigitalEmployeeMarketplaceIntegration
>();

export function registerDigitalEmployeeMarketplaceIntegration(
  integration: DigitalEmployeeMarketplaceIntegration
) {
  REGISTERED_DIGITAL_EMPLOYEE_MARKETPLACE_INTEGRATIONS.set(integration.integrationKey, integration);
}

export function resetDigitalEmployeeMarketplaceIntegrations() {
  REGISTERED_DIGITAL_EMPLOYEE_MARKETPLACE_INTEGRATIONS.clear();
}

export function listDigitalEmployeeMarketplaceIntegrations() {
  return [...REGISTERED_DIGITAL_EMPLOYEE_MARKETPLACE_INTEGRATIONS.values()];
}

export function findDigitalEmployeeMarketplaceIntegration(integrationKey: string) {
  return REGISTERED_DIGITAL_EMPLOYEE_MARKETPLACE_INTEGRATIONS.get(integrationKey) ?? null;
}
