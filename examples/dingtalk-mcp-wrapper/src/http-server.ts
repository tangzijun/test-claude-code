import { createMockDingTalkProvider } from "./providers/mock-dingtalk-provider";
import { createMemoryConfigStore } from "./store/memory-config-store";
import { createHttpHandler } from "./http";

export function startHttpServer(options?: { port?: number }) {
  const port = options?.port ?? Number(process.env.PORT || "4318");
  const handle = createHttpHandler({
    provider: createMockDingTalkProvider(),
    store: createMemoryConfigStore(),
  });

  const bunRuntime = (
    globalThis as typeof globalThis & {
      Bun?: {
        serve(input: {
          port: number;
          fetch(request: Request): Response | Promise<Response>;
        }): { port: number };
      };
    }
  ).Bun;

  if (!bunRuntime) {
    throw new Error("Bun runtime is required to start the HTTP wrapper server.");
  }

  const server = bunRuntime.serve({
    port,
    fetch: handle,
  });

  return server;
}

if (process.argv[1]?.endsWith("/http-server.ts")) {
  const server = startHttpServer();
  console.log(`dingtalk-mcp-wrapper http server listening on http://localhost:${server.port}`);
}
