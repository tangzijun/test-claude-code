import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const DRIZZLE_ADAPTER_FILES = [
  "agent-os-managed-integrations-drizzle-adapter.ts",
  "agent-api-key-drizzle-adapter.ts",
  "contact-directory-drizzle-adapter.ts",
  "contact-management-drizzle-adapter.ts",
  "index.ts",
  "memory-command-drizzle-adapter.ts",
  "message-query-drizzle-adapter.ts",
  "message-record-drizzle-adapter.ts",
  "run-record-drizzle-adapter.ts",
  "runtime-context-drizzle-adapter.ts",
  "task-command-drizzle-adapter.ts",
];

describe("agent os drizzle import boundaries", () => {
  it("does not import the legacy shared db entrypoint", () => {
    for (const file of DRIZZLE_ADAPTER_FILES) {
      const content = readFileSync(
        join(
          process.cwd(),
          "src/lib/agent-os-adapters/persistence/drizzle",
          file
        ),
        "utf8"
      );

      expect(content).not.toContain('from "@/lib/db"');
      expect(content).not.toContain('from "@/lib/db/index"');
    }
  });

  it("uses agent os naming instead of legacy employee identifiers", () => {
    for (const file of DRIZZLE_ADAPTER_FILES) {
      const content = readFileSync(
        join(
          process.cwd(),
          "src/lib/agent-os-adapters/persistence/drizzle",
          file
        ),
        "utf8"
      );

      expect(content).not.toContain("digitalEmployee");
      expect(content).not.toContain("digitalEmployees");
    }

    const schemaContent = readFileSync(
      join(
        process.cwd(),
        "src/lib/agent-os-adapters/persistence/drizzle/agent-os-schema.ts"
      ),
      "utf8"
    );

    expect(schemaContent).not.toContain("digitalEmployee");
    expect(schemaContent).not.toContain("digitalEmployees");
    expect(schemaContent).not.toContain("integrationInstallationsRef");
    expect(schemaContent).not.toContain("agentOsServiceBindings");
    expect(schemaContent).toContain("export const agentOsApiKeys");
    expect(schemaContent).not.toContain("export const agentApiKeys");
  });
});
