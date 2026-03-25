import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

import { createMockDingTalkProvider } from "./providers/mock-dingtalk-provider";
import { createMemoryConfigStore } from "./store/memory-config-store";
import { buildServer } from "./server";

async function main() {
  const server = buildServer({
    provider: createMockDingTalkProvider(),
    store: createMemoryConfigStore(),
  });

  const transport = new StdioServerTransport();
  await server.connect(transport);
}

void main();
