import { agentOsDb } from "./agent-os-db";
import { agentOsMemories } from "./agent-os-schema";
import type { MemoryCommandPort } from "@/lib/agent-os-application/ports/memory-command-port";

type DrizzleDatabase = Pick<typeof agentOsDb, "insert">;

export function createDrizzleMemoryCommandAdapter(
  database: DrizzleDatabase = agentOsDb
): MemoryCommandPort {
  return {
    async writeSuggestions(input) {
      if (input.suggestions.length === 0) {
        return;
      }

      await database.insert(agentOsMemories).values(
        input.suggestions.map((suggestion) => ({
          agentId: input.agentId,
          contactId:
            suggestion.scope === "contact"
              ? suggestion.contactId ?? input.currentContactId
              : null,
          scope: suggestion.scope,
          memoryType: "summary",
          summary: suggestion.summary,
          rationale: suggestion.reasonCode,
          sourceType: "agent_os_core",
          status: "active",
          createdBy: null,
        }))
      );
    },
  };
}
