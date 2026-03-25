import type { RowDataPacket } from "mysql2";
import mysql from "mysql2/promise";

export const AGENT_OS_INTEGRATION_TOOLS_FK = "aos_int_tools_integration_fk";
export const AGENT_OS_TOOL_BINDINGS_INTEGRATION_FK =
  "aos_tool_bindings_integration_fk";
export const AGENT_OS_TOOL_BINDINGS_TOOL_FK = "aos_tool_bindings_tool_fk";

type TableRow = RowDataPacket & { TABLE_NAME: string };
type LedgerCountRow = RowDataPacket & { count: number };
type ForeignKeyRow = RowDataPacket & { CONSTRAINT_NAME: string };
type ColumnDefaultRow = RowDataPacket & {
  TABLE_NAME: string;
  COLUMN_NAME: string;
  COLUMN_DEFAULT: string | null;
};
type ShowTableRow = RowDataPacket & Record<string, string>;

export const AGENT_OS_REQUIRED_TABLES = [
  "agent_os_admins",
  "agent_os_agents",
  "agent_os_api_keys",
  "agent_os_contacts",
  "agent_os_conversations",
  "agent_os_integrations",
  "agent_os_integration_tools",
  "agent_os_memories",
  "agent_os_messages",
  "agent_os_personas",
  "agent_os_run_audits",
  "agent_os_runs",
  "agent_os_tasks",
  "agent_os_tool_bindings",
] as const;

export const AGENT_OS_REQUIRED_FOREIGN_KEYS = [
  "agent_os_agents_org_id_orgs_id_fk",
  "agent_os_api_keys_agent_id_agent_os_agents_id_fk",
  "agent_os_admins_agent_id_agent_os_agents_id_fk",
  "agent_os_contacts_agent_id_agent_os_agents_id_fk",
  "agent_os_conversations_agent_id_agent_os_agents_id_fk",
  "agent_os_conversations_contact_id_agent_os_contacts_id_fk",
  "agent_os_integrations_agent_id_agent_os_agents_id_fk",
  AGENT_OS_INTEGRATION_TOOLS_FK,
  "agent_os_memories_agent_id_agent_os_agents_id_fk",
  "agent_os_memories_contact_id_agent_os_contacts_id_fk",
  "agent_os_memories_run_id_agent_os_runs_id_fk",
  "agent_os_messages_agent_id_agent_os_agents_id_fk",
  "agent_os_messages_conversation_id_agent_os_conversations_id_fk",
  "agent_os_messages_contact_id_agent_os_contacts_id_fk",
  "agent_os_messages_run_id_agent_os_runs_id_fk",
  "agent_os_personas_agent_id_agent_os_agents_id_fk",
  "agent_os_run_audits_agent_id_agent_os_agents_id_fk",
  "agent_os_run_audits_run_id_agent_os_runs_id_fk",
  "agent_os_runs_agent_id_agent_os_agents_id_fk",
  "agent_os_runs_contact_id_agent_os_contacts_id_fk",
  "agent_os_runs_task_id_agent_os_tasks_id_fk",
  "agent_os_tasks_agent_id_agent_os_agents_id_fk",
  "agent_os_tool_bindings_agent_id_agent_os_agents_id_fk",
  AGENT_OS_TOOL_BINDINGS_INTEGRATION_FK,
  AGENT_OS_TOOL_BINDINGS_TOOL_FK,
] as const;

export const AGENT_OS_REQUIRED_COLUMN_DEFAULTS = [
  {
    tableName: "agent_os_runs",
    columnName: "truth_state",
    defaultValue: "understood",
  },
] as const;

type AgentOsMigrationSnapshot = {
  presentTables: Set<string>;
  ledgerTableExists: boolean;
  ledgerRowCount: number;
  presentForeignKeys: Set<string>;
  presentColumnDefaults: Map<string, string | null>;
};

export function summarizeAgentOsMigrationStatus(
  snapshot: AgentOsMigrationSnapshot
) {
  const missingTables = AGENT_OS_REQUIRED_TABLES.filter(
    (table) => !snapshot.presentTables.has(table)
  );
  const missingForeignKeys = AGENT_OS_REQUIRED_FOREIGN_KEYS.filter(
    (foreignKey) => !snapshot.presentForeignKeys.has(foreignKey)
  );
  const missingColumnDefaults = AGENT_OS_REQUIRED_COLUMN_DEFAULTS.filter(
    (columnDefault) =>
      snapshot.presentColumnDefaults.get(
        `${columnDefault.tableName}.${columnDefault.columnName}`
      ) !== columnDefault.defaultValue
  );

  const issues: string[] = [];
  if (!snapshot.ledgerTableExists) {
    issues.push("migration_ledger_missing");
  } else if (snapshot.ledgerRowCount === 0) {
    issues.push("migration_ledger_empty");
  }
  if (missingTables.length > 0) {
    issues.push("required_tables_missing");
  }
  if (missingForeignKeys.length > 0) {
    issues.push("required_foreign_keys_missing");
  }
  if (missingColumnDefaults.length > 0) {
    issues.push("required_column_defaults_missing");
  }

  return {
    ok: issues.length === 0,
    issues,
    missingTables,
    missingForeignKeys,
    missingColumnDefaults,
  };
}

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL environment variable is not set");
  }

  const conn = await mysql.createConnection(process.env.DATABASE_URL);
  const dbName = new URL(process.env.DATABASE_URL).pathname.slice(1);

  const [tableRows] = await conn.query<TableRow[]>(
    `SELECT table_name AS TABLE_NAME
     FROM information_schema.tables
     WHERE table_schema = ? AND table_name LIKE 'agent_os_%'
     ORDER BY table_name`,
    [dbName]
  );

  const [ledgerTableRows] = await conn.query<ShowTableRow[]>(
    "SHOW TABLES LIKE '__drizzle_migrations_agent_os'"
  );

  const ledgerTableExists = ledgerTableRows.length > 0;

  let ledgerRowCount = 0;
  if (ledgerTableExists) {
    const [countRows] = await conn.query<LedgerCountRow[]>(
      "SELECT COUNT(*) AS count FROM __drizzle_migrations_agent_os"
    );
    ledgerRowCount = countRows[0]?.count ?? 0;
  }

  const [foreignKeyRows] = await conn.query<ForeignKeyRow[]>(
    `SELECT constraint_name AS CONSTRAINT_NAME
     FROM information_schema.referential_constraints
     WHERE constraint_schema = ? AND table_name LIKE 'agent_os_%'`,
    [dbName]
  );

  const [columnDefaultRows] = await conn.query<ColumnDefaultRow[]>(
    `SELECT table_name AS TABLE_NAME,
            column_name AS COLUMN_NAME,
            column_default AS COLUMN_DEFAULT
     FROM information_schema.columns
     WHERE table_schema = ? AND table_name LIKE 'agent_os_%'`,
    [dbName]
  );

  await conn.end();

  const summary = summarizeAgentOsMigrationStatus({
    presentTables: new Set(tableRows.map((row) => row.TABLE_NAME)),
    ledgerTableExists,
    ledgerRowCount,
    presentForeignKeys: new Set(
      foreignKeyRows.map((row) => row.CONSTRAINT_NAME)
    ),
    presentColumnDefaults: new Map(
      columnDefaultRows.map((row) => [
        `${row.TABLE_NAME}.${row.COLUMN_NAME}`,
        row.COLUMN_DEFAULT,
      ])
    ),
  });

  const output = {
    ...summary,
    presentTables: tableRows.map((row) => row.TABLE_NAME),
    ledgerTableExists,
    ledgerRowCount,
    presentForeignKeys: foreignKeyRows.map((row) => row.CONSTRAINT_NAME).sort(),
    presentColumnDefaults: columnDefaultRows
      .map((row) => ({
        tableName: row.TABLE_NAME,
        columnName: row.COLUMN_NAME,
        defaultValue: row.COLUMN_DEFAULT,
      }))
      .sort((a, b) =>
        `${a.tableName}.${a.columnName}`.localeCompare(
          `${b.tableName}.${b.columnName}`
        )
      ),
  };

  console.log(JSON.stringify(output, null, 2));
  process.exit(summary.ok ? 0 : 1);
}

const isDirectExecution =
  typeof process !== "undefined" &&
  typeof process.argv[1] === "string" &&
  process.argv[1].endsWith("verify-agent-os-migration.ts");

if (isDirectExecution) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
