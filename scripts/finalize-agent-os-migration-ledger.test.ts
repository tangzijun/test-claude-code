import { describe, expect, it } from "bun:test";
import {
  buildAgentOsLedgerInsert,
  buildAgentOsLedgerInserts,
  shouldFinalizeAgentOsMigrationLedger,
} from "./finalize-agent-os-migration-ledger";

describe("shouldFinalizeAgentOsMigrationLedger", () => {
  it("allows finalization only when schema is complete and ledger is empty", () => {
    expect(
      shouldFinalizeAgentOsMigrationLedger({
        ok: true,
        issues: [],
        missingTables: [],
        missingForeignKeys: [],
        missingColumnDefaults: [],
      })
    ).toBe(false);

    expect(
      shouldFinalizeAgentOsMigrationLedger({
        ok: false,
        issues: ["required_tables_missing"],
        missingTables: ["agent_os_agents"],
        missingForeignKeys: [],
        missingColumnDefaults: [],
      })
    ).toBe(false);

    expect(
      shouldFinalizeAgentOsMigrationLedger({
        ok: false,
        issues: ["migration_ledger_empty"],
        missingTables: [],
        missingForeignKeys: [],
        missingColumnDefaults: [],
      })
    ).toBe(true);
  });
});

describe("buildAgentOsLedgerInsert", () => {
  it("builds the expected ledger payload from migration metadata", () => {
    expect(
      buildAgentOsLedgerInsert({
        hash: "hash_123",
        createdAt: 1774418900458,
      })
    ).toEqual({
      hash: "hash_123",
      createdAt: 1774418900458,
    });
  });
});

describe("buildAgentOsLedgerInserts", () => {
  it("preserves entry ordering when building multiple ledger rows", () => {
    expect(
      buildAgentOsLedgerInserts([
        { hash: "hash_1", createdAt: 1 },
        { hash: "hash_2", createdAt: 2 },
      ])
    ).toEqual([
      { hash: "hash_1", createdAt: 1 },
      { hash: "hash_2", createdAt: 2 },
    ]);
  });
});
