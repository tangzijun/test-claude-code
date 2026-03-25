import { agentOsDb } from "./agent-os-db";
import { agentOsRuns } from "./agent-os-schema";
import type { RunRecordPort } from "@/lib/agent-os-application/ports/run-record-port";

type DrizzleDatabase = Pick<typeof agentOsDb, "insert">;

export function createDrizzleRunRecordAdapter(
  database: DrizzleDatabase = agentOsDb
): RunRecordPort {
  return {
    async record(input) {
      const now = new Date();

      await database.insert(agentOsRuns).values({
        agentId: input.agentId,
        contactId: input.currentContactId,
        taskId: input.outcome.executionResult.affectedTaskId ?? null,
        triggerType: "message",
        status: input.outcome.executionResult.status,
        truthState: input.outcome.truth.state,
        intentType: input.outcome.intent.type,
        draftType: input.outcome.draft.type === "none" ? null : input.outcome.draft.type,
        inputSummary: input.outcome.intent.goal ?? null,
        resultSummary: input.outcome.truth.reasonCode,
        resultPayload: {
          affectedContactId: input.outcome.executionResult.affectedContactId ?? null,
          usedToolCapabilityCodes: input.outcome.executionResult.usedToolCapabilityCodes,
        },
        errorCode: null,
        errorMessage: null,
        triggeredBy: null,
        startedAt: now,
        finishedAt: now,
      });
    },
  };
}
