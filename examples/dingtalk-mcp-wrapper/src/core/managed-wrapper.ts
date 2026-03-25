import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import type {
  IntegrationConfig,
  IntegrationDescriptor,
  IntegrationToolSummary,
  SetupField,
  SetupStatus,
  ValidationResult,
} from "../shared/types";

type ManagedIntegrationApi = {
  describe(): Promise<IntegrationDescriptor> | IntegrationDescriptor;
  getSetupSchema(): Promise<{ fields: SetupField[] }> | { fields: SetupField[] };
  getSetupStatus(): Promise<SetupStatus> | SetupStatus;
  validateSetup(config: IntegrationConfig): Promise<ValidationResult> | ValidationResult;
  listTools(): Promise<IntegrationToolSummary[]> | IntegrationToolSummary[];
};

type ManagedIntegrationServerOptions = {
  name: string;
  version: string;
  integration: ManagedIntegrationApi;
  registerBusinessTools(server: McpServer): void;
};

function asToolResult<T extends Record<string, unknown>>(value: T) {
  return {
    structuredContent: value,
    content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }],
  };
}

export function buildManagedIntegrationServer(options: ManagedIntegrationServerOptions) {
  const server = new McpServer({
    name: options.name,
    version: options.version,
  });

  server.registerTool("integration.describe", {}, async () => asToolResult(await options.integration.describe()));

  server.registerTool("integration.get_setup_schema", {}, async () =>
    asToolResult(await options.integration.getSetupSchema())
  );

  server.registerTool("integration.get_setup_status", {}, async () =>
    asToolResult(await options.integration.getSetupStatus())
  );

  server.registerTool(
    "integration.validate_setup",
    {
      inputSchema: z.record(z.string(), z.string().optional()),
    },
    async (input) => asToolResult(await options.integration.validateSetup(input))
  );

  server.registerTool("integration.list_tools", {}, async () =>
    asToolResult({ tools: await options.integration.listTools() })
  );

  options.registerBusinessTools(server);

  return server;
}
