import { agentOsDb } from "./agent-os-db";
import { agentOsTasks } from "./agent-os-schema";
import type { TaskCommandPort } from "@/lib/agent-os-application/ports/task-command-port";

type DrizzleDatabase = Pick<typeof agentOsDb, "insert">;

function inferDeliveryChannel(requiredToolCapabilityCodes: string[]): string {
  if (requiredToolCapabilityCodes.some((code) => code.includes("email"))) {
    return "email";
  }
  return "agent";
}

export function createDrizzleTaskCommandAdapter(
  database: DrizzleDatabase = agentOsDb
): TaskCommandPort {
  return {
    async createTask(input) {
      const payload = {
        agentId: input.agentId,
        status: "active",
        taskType: "agent_os_task",
        goal: input.draft.goal,
        scheduleType: input.draft.schedule ? "custom" : "none",
        scheduleConfig: input.draft.schedule
          ? { expression: input.draft.schedule }
          : null,
        targetAudience: input.draft.targetContactId
          ? {
              type: "contact",
              contactId: input.draft.targetContactId,
            }
          : {
              type: "contact",
              contactId: input.currentContactId,
            },
        deliveryChannel: inferDeliveryChannel(input.draft.requiredToolCapabilityCodes),
        contentScope: [],
        toolRequirements: input.draft.requiredToolCapabilityCodes,
        createdBy: null,
        updatedBy: null,
      };

      const insertQuery = database.insert(agentOsTasks).values(payload) as
        | Promise<Array<{ id?: string }>>
        | { $returningId: () => Promise<Array<{ id?: string }>> };

      const rows =
        "$returningId" in insertQuery
          ? await insertQuery.$returningId()
          : await insertQuery;

      const taskId = rows[0]?.id;
      if (!taskId) {
        throw new Error("Failed to create task");
      }

      return { taskId };
    },
  };
}
