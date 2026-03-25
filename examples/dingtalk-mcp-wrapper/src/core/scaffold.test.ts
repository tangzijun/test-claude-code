import { describe, expect, it } from "bun:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { z } from "zod";

import { createManagedIntegrationServer, defineManagedIntegration } from "./scaffold";

describe("managed integration scaffold", () => {
  it("builds a server from the four required integration parts", async () => {
    const integration = defineManagedIntegration({
      descriptor: {
        describe: async () => ({
          integrationKey: "scaffold-demo",
          displayName: "Scaffold Demo",
          description: "Validates the managed integration scaffold.",
          integrationMode: "managed",
          installExperience: "guided",
          businessTools: ["scaffold.echo"],
          governanceTools: [
            "integration.describe",
            "integration.get_setup_schema",
            "integration.get_setup_status",
            "integration.validate_setup",
            "integration.list_tools",
          ],
        }),
        listTools: async () => [
          {
            toolKey: "scaffold.echo",
            displayName: "Scaffold Echo",
            executionMode: "direct",
            kind: "read",
            riskLevel: "medium",
          },
        ],
      },
      setup: {
        getSetupSchema: async () => ({
          fields: [
            {
              key: "token",
              label: "Token",
              type: "secret",
              required: true,
              description: "Demo token",
            },
          ],
        }),
        getSetupStatus: async () => ({
          installationState: "ready",
          healthState: "ok",
          missingFields: [],
          nextAction: "none",
          message: "Ready",
        }),
        validateSetup: async (config) => ({
          valid: !!config.token,
          errors: config.token ? [] : [{ field: "token", message: "missing token" }],
          grantedScopes: config.token ? ["echo"] : [],
          healthState: config.token ? "ok" : "error",
        }),
      },
      metadata: {
        name: "scaffold-demo-wrapper",
        version: "0.1.0",
      },
      registerBusinessTools(server) {
        server.registerTool(
          "scaffold.echo",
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
    });

    const server = createManagedIntegrationServer(integration);
    const client = new Client({
      name: "managed-integration-scaffold-test-client",
      version: "0.1.0",
    });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);

    const descriptor = await client.callTool({
      name: "integration.describe",
      arguments: {},
    });
    expect(descriptor.structuredContent).toMatchObject({
      integrationKey: "scaffold-demo",
    });

    const echoed = await client.callTool({
      name: "scaffold.echo",
      arguments: {
        text: "hello scaffold",
      },
    });
    expect(echoed.structuredContent).toEqual({
      echoed: "hello scaffold",
    });

    await Promise.all([client.close(), server.close()]);
  });
});
