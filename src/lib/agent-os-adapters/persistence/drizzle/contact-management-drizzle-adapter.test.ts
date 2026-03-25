import { beforeEach, describe, expect, it, mock } from "bun:test";
import { createDrizzleContactManagementAdapter } from "./contact-management-drizzle-adapter";

const selectResults: unknown[][] = [];

function createSelectChain(result: unknown[]) {
  const chain = {
    from: mock(() => chain),
    where: mock(() => chain),
    limit: mock(async () => result),
    then: (resolve: (value: unknown[]) => unknown) => Promise.resolve(resolve(result)),
  };

  return chain;
}

const select = mock(() => createSelectChain(selectResults.shift() ?? []));
const insertValues = mock(() => ({
  $returningId: async () => [{ id: "contact_1" }],
}));
const insert = mock(() => ({
  values: insertValues,
}));
const updateWhere = mock(async () => []);
const updateSet = mock(() => ({
  where: updateWhere,
}));
const update = mock(() => ({
  set: updateSet,
}));

function createAdapter() {
  return createDrizzleContactManagementAdapter({
    select,
    insert,
    update,
  } as never);
}

describe("drizzle contact management adapter", () => {
  beforeEach(() => {
    selectResults.length = 0;
    select.mockClear();
    insert.mockClear();
    insertValues.mockClear();
    update.mockClear();
    updateSet.mockClear();
    updateWhere.mockClear();
  });

  it("lists contacts and splits permissions from metadata", async () => {
    selectResults.push([
      {
        id: "contact_1",
        agentId: "agent_1",
        name: "Boss",
        status: "active",
        notes: "owner",
        metadata: {
          email: "boss@example.com",
          permissions: ["chat_use_self", "target_other_contacts"],
        },
        createdAt: new Date("2026-03-25T00:00:00.000Z"),
        updatedAt: new Date("2026-03-25T00:00:00.000Z"),
      },
    ]);

    const adapter = createAdapter();
    const rows = await adapter.listContacts({ agentId: "agent_1" });

    expect(rows).toEqual([
      expect.objectContaining({
        id: "contact_1",
        agentId: "agent_1",
        permissions: ["chat_use_self", "target_other_contacts"],
        metadata: { email: "boss@example.com" },
      }),
    ]);
    expect(rows[0]).not.toHaveProperty("employeeId");
  });

  it("creates contacts with permissions merged into metadata", async () => {
    selectResults.push([
      {
        id: "contact_1",
        agentId: "agent_1",
        name: "Boss",
        status: "active",
        notes: null,
        metadata: {
          email: "boss@example.com",
          permissions: ["chat_use_self"],
        },
        createdAt: new Date("2026-03-25T00:00:00.000Z"),
        updatedAt: new Date("2026-03-25T00:00:00.000Z"),
      },
    ]);

    const adapter = createAdapter();
    const created = await adapter.createContact({
      agentId: "agent_1",
      createdBy: "user_1",
      name: "Boss",
      metadata: { email: "boss@example.com" },
      permissions: ["chat_use_self"],
    });

    expect(insert).toHaveBeenCalledTimes(1);
    expect(insertValues.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({
        agentId: "agent_1",
        name: "Boss",
        metadata: {
          email: "boss@example.com",
          permissions: ["chat_use_self"],
        },
      })
    );
    expect(created?.id).toBe("contact_1");
    expect(created).toEqual(
      expect.objectContaining({
        agentId: "agent_1",
      })
    );
    expect(created).not.toHaveProperty("employeeId");
  });

  it("updates contacts and preserves permissions when omitted", async () => {
    selectResults.push(
      [
        {
          id: "contact_1",
          agentId: "agent_1",
          name: "Boss",
          status: "active",
          notes: null,
          metadata: {
            email: "boss@example.com",
            permissions: ["chat_use_self", "target_other_contacts"],
          },
          createdAt: new Date("2026-03-25T00:00:00.000Z"),
          updatedAt: new Date("2026-03-25T00:00:00.000Z"),
        },
      ],
      [
        {
          id: "contact_1",
          agentId: "agent_1",
          name: "Boss Renamed",
          status: "active",
          notes: "owner",
          metadata: {
            email: "boss@example.com",
            permissions: ["chat_use_self", "target_other_contacts"],
          },
          createdAt: new Date("2026-03-25T00:00:00.000Z"),
          updatedAt: new Date("2026-03-25T00:00:01.000Z"),
        },
      ]
    );

    const adapter = createAdapter();
    const updated = await adapter.updateContact({
      agentId: "agent_1",
      contactId: "contact_1",
      patch: {
        name: "Boss Renamed",
        notes: "owner",
      },
    });

    expect(update).toHaveBeenCalledTimes(1);
    expect(updated).toEqual(
      expect.objectContaining({
        agentId: "agent_1",
        name: "Boss Renamed",
        permissions: ["chat_use_self", "target_other_contacts"],
      })
    );
    expect(updated).not.toHaveProperty("employeeId");
  });
});
