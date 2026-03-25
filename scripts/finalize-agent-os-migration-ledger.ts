import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import type { RowDataPacket } from "mysql2";
import mysql from "mysql2/promise";
import {
  summarizeAgentOsMigrationStatus,
  AGENT_OS_REQUIRED_FOREIGN_KEYS,
  AGENT_OS_REQUIRED_TABLES,
} from "./verify-agent-os-migration";

type LedgerStatusSummary = ReturnType<typeof summarizeAgentOsMigrationStatus>;
type TableRow = RowDataPacket & { TABLE_NAME: string };
type LedgerCountRow = RowDataPacket & { count: number };
type ForeignKeyRow = RowDataPacket & { CONSTRAINT_NAME: string };
type ColumnDefaultRow = RowDataPacket & {
  TABLE_NAME: string;
  COLUMN_NAME: string;
  COLUMN_DEFAULT: string | null;
};
type ShowTableRow = RowDataPacket & Record<string, string>;

export function shouldFinalizeAgentOsMigrationLedger(
  summary: LedgerStatusSummary
) {
  return (
    summary.ok === false &&
    summary.issues.length === 1 &&
    summary.issues[0] === "migration_ledger_empty" &&
    summary.missingTables.length === 0 &&
    summary.missingForeignKeys.length === 0 &&
    summary.missingColumnDefaults.length === 0
  );
}

export function buildAgentOsLedgerInsert(input: {
  hash: string;
  createdAt: number;
}) {
  return input;
}

export function buildAgentOsLedgerInserts(
  entries: Array<{ hash: string; createdAt: number }>
) {
  return entries.map((entry) => buildAgentOsLedgerInsert(entry));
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

  if (!shouldFinalizeAgentOsMigrationLedger(summary)) {
    console.log(
      JSON.stringify(
        {
          ok: false,
          reason: "agent_os_ledger_not_safe_to_finalize",
          summary,
        },
        null,
        2
      )
    );
    await conn.end();
    process.exit(1);
  }

  const journal = JSON.parse(
    readFileSync(
      join(process.cwd(), "drizzle/agent-os-migrations/meta/_journal.json"),
      "utf8"
    )
  ) as {
    entries: Array<{ idx: number; when: number; tag: string }>;
  };

  if (journal.entries.length === 0) {
    throw new Error("No agent os migration journal entry found");
  }

  const ledgerInserts = buildAgentOsLedgerInserts(
    journal.entries.map((entry) => {
      const migrationFile = join(
        process.cwd(),
        `drizzle/agent-os-migrations/${entry.tag}.sql`
      );

      const hash = createHash("sha256")
        .update(readFileSync(migrationFile))
        .digest("hex");

      return {
        hash,
        createdAt: entry.when,
      };
    })
  );

  for (const ledgerInsert of ledgerInserts) {
    await conn.query(
      "INSERT INTO __drizzle_migrations_agent_os (`hash`, `created_at`) VALUES (?, ?)",
      [ledgerInsert.hash, ledgerInsert.createdAt]
    );
  }

  await conn.end();

  console.log(
    JSON.stringify(
      {
        ok: true,
        inserted: ledgerInserts,
        requiredTables: AGENT_OS_REQUIRED_TABLES,
        requiredForeignKeys: AGENT_OS_REQUIRED_FOREIGN_KEYS,
      },
      null,
      2
    )
  );
}

const isDirectExecution =
  typeof process !== "undefined" &&
  typeof process.argv[1] === "string" &&
  process.argv[1].endsWith("finalize-agent-os-migration-ledger.ts");

if (isDirectExecution) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
