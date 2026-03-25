import { describe, expect, it } from "bun:test";

describe("drizzle config boundaries", () => {
  it("keeps the default drizzle config pointed at the legacy shared schema", async () => {
    process.env.DATABASE_URL ??=
      "mysql://test:test@127.0.0.1:3306/enterprise-skills-platform";

    const config = (await import("./drizzle.config")).default;

    expect(config.schema).toBe("./src/lib/db/schema.ts");
    expect(config.out).toBe("./drizzle/migrations");
  });

  it("defines an isolated agent os drizzle config", async () => {
    process.env.DATABASE_URL ??=
      "mysql://test:test@127.0.0.1:3306/enterprise-skills-platform";

    const config = (await import("./drizzle.agent-os.config")).default;

    expect(config.schema).toBe(
      "./src/lib/agent-os-adapters/persistence/drizzle/agent-os-schema.ts"
    );
    expect(config.out).toBe("./drizzle/agent-os-migrations");
    expect(config.migrations?.table).toBe("__drizzle_migrations_agent_os");
  });
});
