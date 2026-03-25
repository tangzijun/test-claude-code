import { describe, expect, it } from "bun:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";

import { createMockDingTalkProvider } from "./providers/mock-dingtalk-provider";
import { buildServer } from "./server";
import { createMemoryConfigStore } from "./store/memory-config-store";

describe("dingtalk mcp wrapper server", () => {
  it("lists governance endpoints without exposing business tool execution", async () => {
    const server = buildServer({
      provider: createMockDingTalkProvider(),
      store: createMemoryConfigStore({
        agentId: "100001",
        appKey: "ding-app-key",
        appSecret: "ding-secret",
      }, { authorized: true }),
    });
    const client = new Client({
      name: "dingtalk-wrapper-test-client",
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
    ]);

    const setupStatus = await client.callTool({
      name: "integration.get_setup_status",
      arguments: {},
    });
    expect(setupStatus.structuredContent).toEqual({
      healthState: "ok",
      installationState: "ready",
      message: "钉钉集成已就绪，可继续绑定工具。",
      missingFields: [],
      nextAction: "none",
    });

    await Promise.all([client.close(), server.close()]);
  });
});
