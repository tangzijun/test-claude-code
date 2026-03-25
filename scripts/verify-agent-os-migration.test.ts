import { describe, expect, it } from "bun:test";
import {
  AGENT_OS_REQUIRED_COLUMN_DEFAULTS,
  AGENT_OS_REQUIRED_TABLES,
  AGENT_OS_REQUIRED_FOREIGN_KEYS,
  summarizeAgentOsMigrationStatus,
} from "./verify-agent-os-migration";

describe("summarizeAgentOsMigrationStatus", () => {
  it("reports healthy when all required tables, ledger rows, and foreign keys exist", () => {
    const status = summarizeAgentOsMigrationStatus({
      presentTables: new Set(AGENT_OS_REQUIRED_TABLES),
      ledgerTableExists: true,
      ledgerRowCount: 1,
      presentForeignKeys: new Set(AGENT_OS_REQUIRED_FOREIGN_KEYS),
      presentColumnDefaults: new Map(
        AGENT_OS_REQUIRED_COLUMN_DEFAULTS.map((columnDefault) => [
          `${columnDefault.tableName}.${columnDefault.columnName}`,
          columnDefault.defaultValue,
        ])
      ),
    });

    expect(status.ok).toBe(true);
    expect(status.missingTables).toEqual([]);
    expect(status.missingForeignKeys).toEqual([]);
    expect(status.missingColumnDefaults).toEqual([]);
    expect(status.issues).toEqual([]);
  });

  it("reports missing pieces when schema is only partially applied", () => {
    const status = summarizeAgentOsMigrationStatus({
      presentTables: new Set([
        "agent_os_agents",
        "agent_os_contacts",
        "agent_os_integrations",
      ]),
      ledgerTableExists: true,
      ledgerRowCount: 0,
      presentForeignKeys: new Set([
        "agent_os_contacts_agent_id_agent_os_agents_id_fk",
        "agent_os_integrations_agent_id_agent_os_agents_id_fk",
      ]),
      presentColumnDefaults: new Map(),
    });

    expect(status.ok).toBe(false);
    expect(status.missingTables).toContain("agent_os_api_keys");
    expect(status.missingForeignKeys).toContain(
      "agent_os_tasks_agent_id_agent_os_agents_id_fk"
    );
    expect(status.missingForeignKeys).toContain(
      "aos_int_tools_integration_fk"
    );
    expect(status.missingColumnDefaults).toEqual([
      {
        tableName: "agent_os_runs",
        columnName: "truth_state",
        defaultValue: "understood",
      },
    ]);
    expect(status.issues).toContain("migration_ledger_empty");
    expect(status.issues).toContain("required_column_defaults_missing");
  });
});
