import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { RowDataPacket } from "mysql2";
import mysql from "mysql2/promise";

export const AGENT_OS_MANAGED_MCP_TABLES = [
  "agent_os_integrations",
  "agent_os_integration_tools",
  "agent_os_tool_bindings",
] as const;

type TableRow = RowDataPacket & { TABLE_NAME: string };
type LedgerCountRow = RowDataPacket & { count: number };
type ShowTableRow = RowDataPacket & Record<string, string>;

export function shouldBackfillManagedMcpLedgerEntry(input: {
  ledgerTableExists: boolean;
  ledgerRowCount: number;
  presentTables: Set<string>;
}) {
  return (
    input.ledgerTableExists &&
    input.ledgerRowCount === 2 &&
    AGENT_OS_MANAGED_MCP_TABLES.every((tableName) =>
      input.presentTables.has(tableName)
    )
  );
}

export function buildManagedMcpLedgerInsert(input: {
  hash: string;
  createdAt: number;
}) {
  return input;
}

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL environment variable is not set");
  }

  const journal = JSON.parse(
    readFileSync(
      join(process.cwd(), "drizzle/agent-os-migrations/meta/_journal.json"),
      "utf8"
    )
  ) as {
    entries: Array<{ idx: number; when: number; tag: string }>;
  };

  const managedMcpEntry = journal.entries.find(
    (entry) => entry.tag === "0002_agent_scoped_managed_mcp"
  );

  if (!managedMcpEntry) {
    throw new Error("Managed MCP migration entry not found in agent os journal");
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

  const shouldBackfill = shouldBackfillManagedMcpLedgerEntry({
    ledgerTableExists,
    ledgerRowCount,
    presentTables: new Set(tableRows.map((row) => row.TABLE_NAME)),
  });

  if (!shouldBackfill) {
    console.log(
      JSON.stringify(
        {
          ok: false,
          reason: "agent_os_managed_mcp_ledger_backfill_not_safe",
          ledgerTableExists,
          ledgerRowCount,
          presentTables: tableRows.map((row) => row.TABLE_NAME),
        },
        null,
        2
      )
    );
    await conn.end();
    process.exit(1);
  }

  const migrationFile = join(
    process.cwd(),
    `drizzle/agent-os-migrations/${managedMcpEntry.tag}.sql`
  );
  const insert = buildManagedMcpLedgerInsert({
    hash: createHash("sha256")
      .update(readFileSync(migrationFile))
      .digest("hex"),
    createdAt: managedMcpEntry.when,
  });

  await conn.query(
    "INSERT INTO __drizzle_migrations_agent_os (`hash`, `created_at`) VALUES (?, ?)",
    [insert.hash, insert.createdAt]
  );

  await conn.end();

  console.log(
    JSON.stringify(
      {
        ok: true,
        inserted: insert,
        tag: managedMcpEntry.tag,
      },
      null,
      2
    )
  );
}

const isDirectExecution =
  typeof process !== "undefined" &&
  typeof process.argv[1] === "string" &&
  process.argv[1].endsWith("reconcile-agent-os-migration-ledger.ts");

if (isDirectExecution) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
