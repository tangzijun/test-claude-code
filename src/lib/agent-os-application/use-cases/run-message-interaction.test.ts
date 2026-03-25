import { describe, expect, it, mock } from "bun:test";
import { runMessageInteraction } from "@/lib/agent-os-application/use-cases/run-message-interaction";

describe("agent-os-application runMessageInteraction", () => {
  it("loads runtime context, runs core, and returns the outcome", async () => {
    const kernelModel = {
      decideIntent: mock(async () => ({
        intentType: "task_create" as const,
        goal: "send the daily summary to Alice at 12:00",
      })),
      buildDraft: mock(async () => ({
        draft: {
          type: "task" as const,
          task: {
            goal: "send the daily summary to Alice at 12:00",
            targetContactId: "contact_me",
            requiredToolCapabilityCodes: [],
          },
        },
      })),
      postAction: mock(async () => ({
        truthHint: {
          state: "created" as const,
          reasonCode: "task_created" as const,
        },
        memorySuggestions: [
          {
            scope: "contact" as const,
            contactId: "contact_me",
            summary: "task_created",
            reasonCode: "task_created" as const,
          },
        ],
      })),
    };

    const deps = {
      runtimeContext: {
        loadAgent: mock(async () => ({
          id: "agent_1",
          status: "active" as const,
          defaultToolCapabilityIds: [],
        })),
        loadPersona: mock(async () => ({
          identity: "Operations Assistant",
          responsibilities: ["Track updates"],
          focusAreas: ["Operations"],
        })),
        loadCurrentContact: mock(async () => ({
          id: "contact_me",
          name: "Alice",
          status: "active" as const,
          permissions: ["chat_use_self", "task_create_self"] as const,
        })),
        loadMemories: mock(async () => ({
          agentMemories: [],
          contactMemories: [],
        })),
        loadToolCapabilities: mock(async () => []),
      },
      contactDirectory: {
        findByName: mock(async () => [
          {
            id: "contact_me",
            name: "Alice",
            status: "active" as const,
            channels: {
              email: "alice@example.com",
            },
          },
        ]),
      },
      kernelModel,
      taskCommand: {
        createTask: mock(async () => ({ taskId: "task_1" })),
      },
      runRecord: {
        record: mock(async () => undefined),
      },
      memoryCommand: {
        writeSuggestions: mock(async () => undefined),
      },
      messageRecord: {
        recordInteraction: mock(async () => undefined),
      },
    };

    const result = await runMessageInteraction(
      {
        agentId: "agent_1",
        currentContactId: "contact_me",
        message: {
          content: "send the daily summary to Alice at 12:00",
        },
      },
      deps
    );

    expect(deps.runtimeContext.loadAgent).toHaveBeenCalledTimes(1);
    expect(deps.runtimeContext.loadPersona).toHaveBeenCalledTimes(1);
    expect(deps.runtimeContext.loadCurrentContact).toHaveBeenCalledTimes(1);
    expect(deps.runtimeContext.loadMemories).toHaveBeenCalledTimes(1);
    expect(deps.runtimeContext.loadToolCapabilities).toHaveBeenCalledTimes(1);
    expect(kernelModel.decideIntent).toHaveBeenCalledTimes(1);
    expect(kernelModel.buildDraft).toHaveBeenCalledTimes(1);
    expect(kernelModel.postAction).toHaveBeenCalledTimes(1);
    expect(deps.taskCommand.createTask).toHaveBeenCalledTimes(1);
    expect(deps.runRecord.record).toHaveBeenCalledTimes(1);
    expect(deps.runRecord.record.mock.calls[0]?.[0]?.agentId).toBe("agent_1");
    expect(deps.runRecord.record.mock.calls[0]?.[0]?.currentContactId).toBe("contact_me");
    expect(deps.memoryCommand.writeSuggestions.mock.calls[0]?.[0]?.agentId).toBe("agent_1");
    expect(deps.memoryCommand.writeSuggestions.mock.calls[0]?.[0]?.currentContactId).toBe("contact_me");
    expect(deps.messageRecord.recordInteraction).toHaveBeenCalledTimes(1);
    expect(deps.messageRecord.recordInteraction.mock.calls[0]?.[0]).toEqual({
      agentId: "agent_1",
      currentContactId: "contact_me",
      userMessage: {
        content: "send the daily summary to Alice at 12:00",
      },
      outcome: result.outcome,
    });
    expect(result.outcome.intent.type).toBe("task_create");
    expect(result.outcome.executionResult.affectedTaskId).toBe("task_1");
  });
});
