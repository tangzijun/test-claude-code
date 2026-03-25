import { beforeEach, describe, expect, it, mock } from "bun:test";
import type {
  BuildDraftModelInput,
  PostActionModelInput,
} from "@/lib/agent-os-core/contracts";

const generateTextMock = mock(async () => ({
  output: {
    goal: "model draft goal",
    targetContactId: "contact_me",
    requiredToolCapabilityCodes: ["deliver_email"],
  },
}));

mock.module("ai", () => ({
  generateText: generateTextMock,
  Output: {
    object: mock((options: unknown) => options),
  },
}));

mock.module("@/lib/ai/gateway", () => ({
  gateway: mock((model: string) => ({ model })),
}));

const modulePromise = import("./ai-sdk-kernel-model-adapter");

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
    usedToolCapabilityCodes: ["deliver_email"],
  },
  currentContact: {
    id: "contact_me",
    name: "Alice",
  },
};

describe("ai sdk kernel model adapter buildDraft generation", () => {
  beforeEach(() => {
    generateTextMock.mockReset();
    generateTextMock.mockResolvedValue({
      output: {
        goal: "model draft goal",
        targetContactId: "contact_me",
        requiredToolCapabilityCodes: ["deliver_email"],
      },
    });
  });

  it("uses generateText for task draft generation", async () => {
    const { createAiSdkKernelModelAdapter } = await modulePromise;
    const adapter = createAiSdkKernelModelAdapter();

    const result = await adapter.buildDraft(buildDraftInput);

    expect(generateTextMock).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      draft: {
        type: "task",
        task: {
          goal: "model draft goal",
          targetContactId: "contact_me",
          requiredToolCapabilityCodes: ["deliver_email"],
        },
      },
    });
  });

  it("falls back to structured draft generation when generateText fails", async () => {
    generateTextMock.mockRejectedValueOnce(new Error("model failed"));

    const { createAiSdkKernelModelAdapter } = await modulePromise;
    const adapter = createAiSdkKernelModelAdapter();

    const result = await adapter.buildDraft(buildDraftInput);

    expect(generateTextMock).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      draft: {
        type: "task",
        task: {
          goal: "send the daily summary to Alice at 12:00",
          targetContactId: "contact_me",
          requiredToolCapabilityCodes: [],
        },
      },
    });
  });

  it("uses generateText for postAction generation", async () => {
    generateTextMock.mockResolvedValueOnce({
      output: {
        truthHint: {
          state: "created",
          reasonCode: "task_created",
          summary: "task created",
        },
        memorySuggestions: [
          {
            scope: "contact",
            contactId: "contact_me",
            summary: "follow up created",
            reasonCode: "task_created",
          },
        ],
      },
    });

    const { createAiSdkKernelModelAdapter } = await modulePromise;
    const adapter = createAiSdkKernelModelAdapter();

    const result = await adapter.postAction(postActionInput);

    expect(generateTextMock).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      truthHint: {
        state: "created",
        reasonCode: "task_created",
        summary: "task created",
      },
      memorySuggestions: [
        {
          scope: "contact",
          contactId: "contact_me",
          summary: "follow up created",
          reasonCode: "task_created",
        },
      ],
    });
  });

  it("falls back to structured postAction when generateText fails", async () => {
    generateTextMock.mockRejectedValueOnce(new Error("model failed"));

    const { createAiSdkKernelModelAdapter } = await modulePromise;
    const adapter = createAiSdkKernelModelAdapter();

    const result = await adapter.postAction(postActionInput);

    expect(generateTextMock).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      truthHint: {
        state: "created",
        reasonCode: "task_created",
      },
      memorySuggestions: [],
    });
  });

  it("classifies timeout failures and falls back for buildDraft", async () => {
    generateTextMock.mockImplementationOnce(
      () =>
        new Promise(() => {
          // intentionally never resolves
        })
    );

    const { createAiSdkKernelModelAdapter } = await modulePromise;
    const onKernelModelError = mock(() => undefined);
    const adapter = createAiSdkKernelModelAdapter({
      timeoutMs: 1,
      onKernelModelError,
    });

    const result = await adapter.buildDraft(buildDraftInput);

    expect(onKernelModelError).toHaveBeenCalledTimes(1);
    expect(onKernelModelError.mock.calls[0]?.[0]?.stage).toBe("build_draft");
    expect(onKernelModelError.mock.calls[0]?.[0]?.reason).toBe("timeout");
    expect(result).toEqual({
      draft: {
        type: "task",
        task: {
          goal: "send the daily summary to Alice at 12:00",
          targetContactId: "contact_me",
          requiredToolCapabilityCodes: [],
        },
      },
    });
  });
});
