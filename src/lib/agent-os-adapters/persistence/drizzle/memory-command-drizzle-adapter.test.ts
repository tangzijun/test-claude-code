import { beforeEach, describe, expect, it, mock } from "bun:test";
import type { MemoryCommandPort } from "@/lib/agent-os-application/ports/memory-command-port";
import { createDrizzleMemoryCommandAdapter } from "@/lib/agent-os-adapters/persistence/drizzle/memory-command-drizzle-adapter";

const values = mock(async (_payload: unknown) => undefined);
const insert = mock(() => ({
  values,
}));

function createAdapter(): MemoryCommandPort {
  return createDrizzleMemoryCommandAdapter({
    insert,
  } as never);
}

describe("drizzle memory command adapter", () => {
  beforeEach(() => {
    insert.mockClear();
    values.mockClear();
  });

  it("writes memory suggestions into the current memory schema", async () => {
    const adapter = createAdapter();

    await adapter.writeSuggestions({
      agentId: "agent_1",
      currentContactId: "contact_self",
      suggestions: [
        {
          scope: "contact",
          contactId: "contact_self",
          summary: "task_created",
          reasonCode: "task_created",
        },
        {
          scope: "agent",
          summary: "agent_summary",
          reasonCode: "conversation_understood",
        },
      ],
    });

    expect(insert).toHaveBeenCalledTimes(1);
    expect(values.mock.calls[0]?.[0]).toEqual([
      {
        agentId: "agent_1",
        contactId: "contact_self",
        scope: "contact",
        memoryType: "summary",
        summary: "task_created",
        rationale: "task_created",
        sourceType: "agent_os_core",
        status: "active",
        createdBy: null,
      },
      {
        agentId: "agent_1",
        contactId: null,
        scope: "agent",
        memoryType: "summary",
        summary: "agent_summary",
        rationale: "conversation_understood",
        sourceType: "agent_os_core",
        status: "active",
        createdBy: null,
      },
    ]);
  });
});
