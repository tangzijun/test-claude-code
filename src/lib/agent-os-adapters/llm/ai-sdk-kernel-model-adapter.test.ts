import { describe, expect, it, mock } from "bun:test";
import { createAiSdkKernelModelAdapter } from "@/lib/agent-os-adapters/llm";
import type {
  BuildDraftModelInput,
  DecideIntentModelInput,
  PostActionModelInput,
} from "@/lib/agent-os-core/contracts";

const decideIntentInput: DecideIntentModelInput = {
  agent: { id: "agent_1" },
  persona: {
    identity: "Operations Assistant",
    responsibilities: ["Track updates"],
    rulesSummary: "Be concise.",
  },
  currentContact: {
    id: "contact_me",
    name: "Alice",
    permissions: ["chat_use_self", "task_create_self"],
  },
  message: {
    content: "send the daily summary to Alice at 12:00",
  },
  memory: {
    agentSummaries: ["Agent memory"],
    contactSummaries: ["Contact memory"],
  },
};

const buildDraftInput: BuildDraftModelInput = {
  intent: {
    type: "task_create",
    goal: "send the daily summary to Alice at 12:00",
  },
  persona: {
    identity: "Operations Assistant",
    responsibilities: ["Track updates"],
    rulesSummary: "Be concise.",
  },
  currentContact: {
    id: "contact_me",
    name: "Alice",
    permissions: ["chat_use_self", "task_create_self"],
  },
  resolvedContacts: [{ id: "contact_me", name: "Alice" }],
  memory: {
    agentSummaries: ["Agent memory"],
    contactSummaries: ["Contact memory"],
  },
  toolCapabilities: [
    {
      code: "deliver_email",
      purpose: "Deliver email",
      requiredTargetFields: ["email"],
    },
  ],
};

const postActionInput: PostActionModelInput = {
  intent: {
    type: "task_create",
    goal: "send the daily summary to Alice at 12:00",
  },
  draft: {
    type: "task",
  },
  executionResult: {
    status: "completed",
    summaryCode: "task_created",
    affectedTaskId: "task_1",
    affectedContactId: "contact_me",
    usedToolCapabilityCodes: [],
  },
  currentContact: {
    id: "contact_me",
    name: "Alice",
  },
};

describe("ai sdk kernel model adapter", () => {
  it("delegates decide intent through an injected executor", async () => {
    const decideIntentExecutor = mock(async () => ({
      intentType: "task_create" as const,
      goal: "model goal",
      confidence: 0.92,
    }));

    const adapter = createAiSdkKernelModelAdapter({
      decideIntentExecutor,
    });

    const result = await adapter.decideIntent(decideIntentInput);

    expect(decideIntentExecutor).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      intentType: "task_create",
      goal: "model goal",
      confidence: 0.92,
    });
  });

  it("delegates buildDraft through an injected executor", async () => {
    const buildDraftExecutor = mock(async () => ({
      draft: {
        type: "task" as const,
        task: {
          goal: "executor draft goal",
          targetContactId: "contact_me",
          requiredToolCapabilityCodes: ["deliver_email"],
        },
      },
    }));

    const adapter = createAiSdkKernelModelAdapter({
      buildDraftExecutor,
    });
    const result = await adapter.buildDraft(buildDraftInput);

    expect(buildDraftExecutor).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      draft: {
        type: "task",
        task: {
          goal: "executor draft goal",
          targetContactId: "contact_me",
          requiredToolCapabilityCodes: ["deliver_email"],
        },
      },
    });
  });

  it("delegates postAction through an injected executor", async () => {
    const postActionExecutor = mock(async () => ({
      truthHint: {
        state: "created" as const,
        reasonCode: "task_created" as const,
      },
      memorySuggestions: [],
    }));

    const adapter = createAiSdkKernelModelAdapter({
      postActionExecutor,
    });
    const result = await adapter.postAction(postActionInput);

    expect(postActionExecutor).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      truthHint: {
        state: "created",
        reasonCode: "task_created",
      },
      memorySuggestions: [],
    });
  });

  it("reports classified fallback errors to the observer", async () => {
    const onKernelModelError = mock(() => undefined);
    const decideIntentExecutor = mock(
      async () => {
        throw new Error("boom");
      }
    );

    const adapter = createAiSdkKernelModelAdapter({
      decideIntentExecutor,
      onKernelModelError,
    });

    const result = await adapter.decideIntent(decideIntentInput);

    expect(onKernelModelError).toHaveBeenCalledTimes(1);
    expect(onKernelModelError.mock.calls[0]?.[0]).toEqual({
      stage: "decide_intent",
      reason: "generation_failed",
      error: expect.any(Error),
    });
    expect(result).toEqual({
      intentType: "task_create",
      goal: "send the daily summary to Alice at 12:00",
    });
  });
});
