import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import type {
  IntegrationConfig,
  IntegrationDescriptor,
  IntegrationToolSummary,
  SetupField,
  SetupStatus,
  ValidationResult,
} from "../shared/types";
import { buildManagedIntegrationServer } from "./managed-wrapper";

type IntegrationDescriptorApi = {
  describe(): Promise<IntegrationDescriptor> | IntegrationDescriptor;
  listTools(): Promise<IntegrationToolSummary[]> | IntegrationToolSummary[];
};

type IntegrationSetupApi = {
  getSetupSchema(): Promise<{ fields: SetupField[] }> | { fields: SetupField[] };
  getSetupStatus(): Promise<SetupStatus> | SetupStatus;
  validateSetup(config: IntegrationConfig): Promise<ValidationResult> | ValidationResult;
};

export type ManagedIntegrationDefinition = {
  metadata: {
    name: string;
    version: string;
  };
  descriptor: IntegrationDescriptorApi;
  setup: IntegrationSetupApi;
  registerBusinessTools(server: McpServer): void;
};

export function defineManagedIntegration(definition: ManagedIntegrationDefinition) {
  return definition;
}

export function createManagedIntegrationServer(definition: ManagedIntegrationDefinition) {
  return buildManagedIntegrationServer({
    name: definition.metadata.name,
    version: definition.metadata.version,
    integration: {
      describe: definition.descriptor.describe,
      getSetupSchema: definition.setup.getSetupSchema,
      getSetupStatus: definition.setup.getSetupStatus,
      validateSetup: definition.setup.validateSetup,
      listTools: definition.descriptor.listTools,
    },
    registerBusinessTools: definition.registerBusinessTools,
  });
}
