import { describe, expect, it } from "bun:test";
import {
  AGENT_OS_MANAGED_MCP_TABLES,
  buildManagedMcpLedgerInsert,
  shouldBackfillManagedMcpLedgerEntry,
} from "./reconcile-agent-os-migration-ledger";

describe("shouldBackfillManagedMcpLedgerEntry", () => {
  it("allows backfill when the ledger is missing only the managed MCP bootstrap entry", () => {
    expect(
      shouldBackfillManagedMcpLedgerEntry({
        ledgerTableExists: true,
        ledgerRowCount: 2,
        presentTables: new Set(AGENT_OS_MANAGED_MCP_TABLES),
      })
    ).toBe(true);
  });

  it("rejects backfill when the managed MCP tables are not fully present", () => {
    expect(
      shouldBackfillManagedMcpLedgerEntry({
        ledgerTableExists: true,
        ledgerRowCount: 2,
        presentTables: new Set(["agent_os_integrations", "agent_os_tool_bindings"]),
      })
    ).toBe(false);
  });
});

describe("buildManagedMcpLedgerInsert", () => {
  it("uses the migration journal metadata unchanged", () => {
    expect(
      buildManagedMcpLedgerInsert({
        hash: "hash_0002",
        createdAt: 1774427291505,
      })
    ).toEqual({
      hash: "hash_0002",
      createdAt: 1774427291505,
    });
  });
});
