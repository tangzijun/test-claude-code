import { describe, expect, it } from "bun:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { z } from "zod";

import { buildManagedIntegrationServer } from "./managed-wrapper";

describe("managed wrapper core", () => {
  it("registers standard governance tools and provider-specific business tools", async () => {
    const server = buildManagedIntegrationServer({
      integration: {
        describe: async () => ({
          integrationKey: "example",
          displayName: "示例集成",
          description: "用于验证通用 managed wrapper 核心。",
          integrationMode: "managed",
          installExperience: "guided",
          businessTools: ["example.echo"],
          governanceTools: [
            "integration.describe",
            "integration.get_setup_schema",
            "integration.get_setup_status",
            "integration.validate_setup",
            "integration.list_tools",
          ],
        }),
        getSetupSchema: async () => ({
          fields: [
            {
              key: "token",
              label: "Token",
              type: "secret",
              required: true,
              description: "示例 token。",
            },
          ],
        }),
        getSetupStatus: async () => ({
          installationState: "ready",
          healthState: "ok",
          missingFields: [],
          nextAction: "none",
          message: "示例集成已就绪。",
        }),
        validateSetup: async (config) => ({
          valid: !!config.token,
          errors: config.token ? [] : [{ field: "token", message: "缺少 token" }],
          grantedScopes: config.token ? ["echo"] : [],
          healthState: config.token ? "ok" : "error",
        }),
        listTools: async () => [
          {
            toolKey: "example.echo",
            displayName: "示例回声工具",
            executionMode: "direct",
            kind: "read",
            riskLevel: "medium",
          },
        ],
      },
      name: "example-wrapper-test",
      registerBusinessTools(server) {
        server.registerTool(
          "example.echo",
          {
            inputSchema: {
              text: z.string(),
            },
          },
          async (input) => ({
            structuredContent: {
              echoed: input.text,
            },
            content: [{ type: "text", text: input.text }],
          })
        );
      },
      version: "0.1.0",
    });

    const client = new Client({
      name: "managed-wrapper-core-test-client",
      version: "0.1.0",
    });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);

    const tools = await client.listTools();
    expect(tools.tools.map((tool) => tool.name)).toEqual([
      "integration.describe",
      "integration.get_setup_schema",
      "integration.get_setup_status",
      "integration.validate_setup",
      "integration.list_tools",
      "example.echo",
    ]);

    const descriptor = await client.callTool({
      name: "integration.describe",
      arguments: {},
    });
    expect(descriptor.structuredContent).toMatchObject({
      integrationKey: "example",
      displayName: "示例集成",
    });

    const result = await client.callTool({
      name: "example.echo",
      arguments: {
        text: "hello",
      },
    });
    expect(result.structuredContent).toEqual({
      echoed: "hello",
    });

    await Promise.all([client.close(), server.close()]);
  });
});
