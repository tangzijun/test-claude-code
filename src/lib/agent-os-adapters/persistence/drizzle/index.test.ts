import { describe, expect, it, mock } from "bun:test";
import { createDrizzleAgentOsAdapterSet } from "@/lib/agent-os-adapters/persistence/drizzle";

describe("drizzle agent os adapter set", () => {
  it("assembles the persistence adapters behind one factory", () => {
    const adapters = createDrizzleAgentOsAdapterSet({
      select: (() => {
        throw new Error("not used");
      }) as never,
      insert: (() => {
        throw new Error("not used");
      }) as never,
    });

    expect(typeof adapters.runtimeContext.loadAgent).toBe("function");
    expect(typeof adapters.contactDirectory.findByName).toBe("function");
    expect(typeof adapters.kernelModel.decideIntent).toBe("function");
    expect(typeof adapters.taskCommand.createTask).toBe("function");
    expect(typeof adapters.runRecord.record).toBe("function");
    expect(typeof adapters.memoryCommand.writeSuggestions).toBe("function");
    expect(typeof adapters.messageRecord.recordInteraction).toBe("function");
    expect(typeof adapters.messageQuery.listMessages).toBe("function");
    expect(typeof adapters.managedIntegrations.listAgentIntegrations).toBe(
      "function"
    );
  });

  it("accepts explicit kernel model config overrides", async () => {
    const decideIntent = mock(async () => ({
      intentType: "conversation" as const,
      goal: "hello",
    }));
    const buildDraft = mock(async () => ({ draft: { type: "none" as const } }));
    const postAction = mock(async () => ({ memorySuggestions: [] }));

    const adapters = createDrizzleAgentOsAdapterSet(
      {
        select: (() => {
          throw new Error("not used");
        }) as never,
        insert: (() => {
          throw new Error("not used");
        }) as never,
      },
      {
        kernelModel: {
          decideIntent,
          buildDraft,
          postAction,
        },
      }
    );

    const result = await adapters.kernelModel.decideIntent({
      agent: { id: "agent_1" },
      persona: { identity: "Assistant", responsibilities: [] },
      currentContact: { id: "contact_1", name: "Alice", permissions: [] },
      message: { content: "hello" },
      memory: { agentSummaries: [], contactSummaries: [] },
    });

    expect(result.intentType).toBe("conversation");
    expect(decideIntent).toHaveBeenCalledTimes(1);
    expect(buildDraft).not.toHaveBeenCalled();
    expect(postAction).not.toHaveBeenCalled();
  });

  it("bridges kernel model fallback events to the observability port", async () => {
    const recordKernelModelFallback = mock(() => undefined);

    const adapters = createDrizzleAgentOsAdapterSet(
      {
        select: (() => {
          throw new Error("not used");
        }) as never,
        insert: (() => {
          throw new Error("not used");
        }) as never,
      },
      {
        kernelModelConfig: {
          timeoutMs: 5,
        },
        observability: {
          recordKernelModelFallback,
        },
      }
    );

    const never = new Promise<never>(() => undefined);

    await adapters.kernelModel.buildDraft({
      intent: { type: "task_create", goal: "Create a draft" },
      persona: {
        identity: "Assistant",
        responsibilities: [],
      },
      currentContact: {
        id: "contact_1",
        name: "Alice",
        permissions: ["task_create_self"],
      },
      resolvedContacts: [],
      memory: {
        agentSummaries: [],
        contactSummaries: [],
      },
      toolCapabilities: [],
    });

    expect(recordKernelModelFallback).toHaveBeenCalledTimes(1);
    expect(recordKernelModelFallback.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({
        stage: "build_draft",
      })
    );
  });
});
