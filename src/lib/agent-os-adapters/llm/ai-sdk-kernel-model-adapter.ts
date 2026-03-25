import { generateText, Output } from "ai";
import { z } from "zod";
import { gateway } from "@/lib/ai/gateway";
import type {
  BuildDraftModelInput,
  BuildDraftModelOutput,
  DecideIntentModelInput,
  DecideIntentModelOutput,
  KernelModelPort,
  PostActionModelInput,
  PostActionModelOutput,
} from "@/lib/agent-os-core/contracts";
import { isRuntimeReasonCode } from "@/lib/agent-os-core/contracts";
import {
  getAgentOsKernelModelConfig,
  type AgentOsKernelModelConfig,
} from "./config";
import { logAgentOsKernelModelError } from "./observability";

const DecideIntentModelOutputSchema = z.object({
  intentType: z.enum([
    "conversation",
    "task_create",
    "task_update",
    "identity_update",
    "action_execute",
    "clarification",
  ]),
  goal: z.string().nullable().optional(),
  confidence: z.number().min(0).max(1).optional(),
});

const BuildTaskDraftModelOutputSchema = z.object({
  goal: z.string().min(1),
  targetContactId: z.string().nullable().optional(),
  requiredToolCapabilityCodes: z.array(z.string()).default([]),
});

const PostActionModelOutputSchema = z.object({
  truthHint: z
    .object({
      state: z.enum(["understood", "drafted", "created", "executed", "incomplete"]),
      reasonCode: z.string(),
      summary: z.string().nullable().optional(),
    })
    .optional(),
  memorySuggestions: z
    .array(
      z.object({
        scope: z.enum(["agent", "contact"]),
        contactId: z.string().nullable().optional(),
        summary: z.string(),
        reasonCode: z.string(),
      })
    )
    .default([]),
});

export type DecideIntentExecutor = (
  input: DecideIntentModelInput
) => Promise<DecideIntentModelOutput>;

export type BuildDraftExecutor = (
  input: BuildDraftModelInput
) => Promise<BuildDraftModelOutput>;

export type PostActionExecutor = (
  input: PostActionModelInput
) => Promise<PostActionModelOutput>;

export type AiSdkKernelModelAdapterOptions = {
  model?: string;
  timeoutMs?: number;
  logger?: (...args: unknown[]) => void;
  onKernelModelError?: (input: {
    stage: "decide_intent" | "build_draft" | "post_action";
    reason: "timeout" | "generation_failed";
    error: unknown;
  }) => void;
  decideIntentExecutor?: DecideIntentExecutor;
  buildDraftExecutor?: BuildDraftExecutor;
  postActionExecutor?: PostActionExecutor;
};

export type { AgentOsKernelModelConfig };

export function createAiSdkKernelModelAdapter(
  options: AiSdkKernelModelAdapterOptions = {}
): KernelModelPort {
  const config = getAgentOsKernelModelConfig();
  const model = options.model ?? config.model;
  const timeoutMs = options.timeoutMs ?? config.timeoutMs;

  return {
    decideIntent: (input) =>
      runKernelStage({
        stage: "decide_intent",
        execute: () =>
          options.decideIntentExecutor
            ? options.decideIntentExecutor(input)
            : defaultDecideIntentExecutor(input, model),
        fallback: () => decideIntentFallback(input),
        timeoutMs,
        model,
        logger: options.logger,
        onKernelModelError: options.onKernelModelError,
      }),
    buildDraft: (input) =>
      runKernelStage({
        stage: "build_draft",
        execute: () =>
          options.buildDraftExecutor
            ? options.buildDraftExecutor(input)
            : defaultBuildDraftExecutor(input, model),
        fallback: () => buildDraftFallback(input),
        timeoutMs,
        model,
        logger: options.logger,
        onKernelModelError: options.onKernelModelError,
      }),
    postAction: (input) =>
      runKernelStage({
        stage: "post_action",
        execute: () =>
          options.postActionExecutor
            ? options.postActionExecutor(input)
            : defaultPostActionExecutor(input, model),
        fallback: () => postActionFallback(input),
        timeoutMs,
        model,
        logger: options.logger,
        onKernelModelError: options.onKernelModelError,
      }),
  };
}

async function defaultDecideIntentExecutor(
  input: DecideIntentModelInput,
  model: string
): Promise<DecideIntentModelOutput> {
  const result = await generateText({
    model: gateway(model),
    output: Output.object({
      schema: DecideIntentModelOutputSchema,
    }),
    system: buildDecideIntentSystemPrompt(input),
    prompt: [
      "Classify the user's primary intent for Agent OS kernel execution.",
      "Return only the structured object.",
      `Message: ${input.message.content}`,
    ].join("\n"),
  });

  return result.output;
}

async function defaultBuildDraftExecutor(
  input: BuildDraftModelInput,
  model: string
): Promise<BuildDraftModelOutput> {
  if (input.intent.type !== "task_create") {
    return {
      draft: { type: "none" },
    };
  }

  const result = await generateText({
    model: gateway(model),
    output: Output.object({
      schema: BuildTaskDraftModelOutputSchema,
    }),
    system: buildTaskDraftSystemPrompt(input),
    prompt: [
      "Generate a structured task draft for Agent OS.",
      "Return only the structured object.",
      `Intent goal: ${input.intent.goal ?? "task_create"}`,
    ].join("\n"),
  });

  return {
    draft: {
      type: "task",
      task: {
        goal: result.output.goal,
        targetContactId: result.output.targetContactId ?? null,
        requiredToolCapabilityCodes: result.output.requiredToolCapabilityCodes,
      },
    },
  };
}

async function defaultPostActionExecutor(
  input: PostActionModelInput,
  model: string
): Promise<PostActionModelOutput> {
  const result = await generateText({
    model: gateway(model),
    output: Output.object({
      schema: PostActionModelOutputSchema,
    }),
    system: buildPostActionSystemPrompt(input),
    prompt: [
      "Generate the post-action semantic result for Agent OS.",
      "Return only the structured object.",
      `Execution summary: ${input.executionResult.summaryCode}`,
    ].join("\n"),
  });

  const fallback = postActionFallback(input);
  let truthHint: PostActionModelOutput["truthHint"] = fallback.truthHint;
  if (
    result.output.truthHint &&
    isRuntimeReasonCode(result.output.truthHint.reasonCode)
  ) {
    truthHint = {
      state: result.output.truthHint.state,
      reasonCode: result.output.truthHint.reasonCode,
      summary: result.output.truthHint.summary,
    };
  }

  const memorySuggestions = result.output.memorySuggestions.map((suggestion) => ({
    ...suggestion,
    reasonCode: isRuntimeReasonCode(suggestion.reasonCode)
      ? suggestion.reasonCode
      : "blocked",
  }));

  return {
    truthHint,
    memorySuggestions,
  };
}

function buildDecideIntentSystemPrompt(input: DecideIntentModelInput): string {
  return [
    "You are the Agent OS kernel intent classifier.",
    "Classify only the primary intent and a concise goal.",
    "Do not decide permissions, contact resolution, or execution outcomes.",
    `Persona identity: ${input.persona.identity}`,
    `Persona responsibilities: ${input.persona.responsibilities.join(", ") || "none"}`,
    `Current contact: ${input.currentContact.name}`,
    `Current contact permissions: ${input.currentContact.permissions.join(", ") || "none"}`,
    `Agent memory summaries: ${input.memory.agentSummaries.join(" | ") || "none"}`,
    `Contact memory summaries: ${input.memory.contactSummaries.join(" | ") || "none"}`,
  ].join("\n");
}

function decideIntentFallback(
  input: DecideIntentModelInput
): DecideIntentModelOutput {
  const content = input.message.content.toLowerCase();

  if (
    content.includes("send") ||
    content.includes("daily summary") ||
    content.includes("every day") ||
    content.includes("12:00")
  ) {
    return {
      intentType: "task_create",
      goal: input.message.content,
    };
  }

  return {
    intentType: "conversation",
    goal: input.message.content,
  };
}

function buildTaskDraftSystemPrompt(input: BuildDraftModelInput): string {
  return [
    "You are the Agent OS kernel task draft generator.",
    "Generate only a structured task draft.",
    "Do not decide permissions or execution results.",
    `Persona identity: ${input.persona.identity}`,
    `Current contact: ${input.currentContact.name}`,
    `Resolved contacts: ${
      input.resolvedContacts?.map((contact) => `${contact.name}:${contact.id}`).join(" | ") ||
      "none"
    }`,
    `Available tool capabilities: ${
      input.toolCapabilities.map((tool) => tool.code).join(", ") || "none"
    }`,
    `Agent memory summaries: ${input.memory.agentSummaries.join(" | ") || "none"}`,
    `Contact memory summaries: ${input.memory.contactSummaries.join(" | ") || "none"}`,
  ].join("\n");
}

function buildDraftFallback(input: BuildDraftModelInput): BuildDraftModelOutput {
  return {
    draft: {
      type: "task",
      task: {
        goal: input.intent.goal ?? "task_create",
        targetContactId: input.resolvedContacts?.[0]?.id ?? null,
        requiredToolCapabilityCodes: [],
      },
    },
  };
}

function buildPostActionSystemPrompt(input: PostActionModelInput): string {
  return [
    "You are the Agent OS kernel post-action reasoner.",
    "Generate only a structured post-action result.",
    "Do not fabricate execution facts.",
    `Intent type: ${input.intent.type}`,
    `Intent goal: ${input.intent.goal ?? "none"}`,
    `Draft type: ${input.draft.type}`,
    `Execution status: ${input.executionResult.status}`,
    `Execution summary: ${input.executionResult.summaryCode}`,
    `Current contact: ${input.currentContact.name}`,
  ].join("\n");
}

function postActionFallback(input: PostActionModelInput): PostActionModelOutput {
  if (
    input.executionResult.status === "completed" &&
    input.intent.type === "task_create"
  ) {
    return {
      truthHint: {
        state: "created",
        reasonCode: "task_created",
      },
      memorySuggestions: [],
    };
  }

  if (
    input.executionResult.status === "completed" &&
    input.intent.type === "conversation"
  ) {
    return {
      truthHint: {
        state: "understood",
        reasonCode: "conversation_understood",
      },
      memorySuggestions: [],
    };
  }

  return {
    memorySuggestions: [],
  };
}

async function runKernelStage<T>(input: {
  stage: "decide_intent" | "build_draft" | "post_action";
  execute: () => Promise<T>;
  fallback: () => T;
  timeoutMs?: number;
  model?: string;
  logger?: (...args: unknown[]) => void;
  onKernelModelError?: (input: {
    stage: "decide_intent" | "build_draft" | "post_action";
    reason: "timeout" | "generation_failed";
    error: unknown;
  }) => void;
}): Promise<T> {
  try {
    return await withTimeout(input.execute(), input.timeoutMs);
  } catch (error) {
    const reason = isTimeoutError(error) ? "timeout" : "generation_failed";
    logAgentOsKernelModelError({
      logger: input.logger,
      stage: input.stage,
      reason,
      model: input.model,
      error,
    });
    input.onKernelModelError?.({
      stage: input.stage,
      reason,
      error,
    });
    return input.fallback();
  }
}

async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs = 5000
): Promise<T> {
  let timeoutHandle: ReturnType<typeof setTimeout> | undefined;

  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutHandle = setTimeout(() => {
      reject(new Error("kernel_model_timeout"));
    }, timeoutMs);
  });

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timeoutHandle) {
      clearTimeout(timeoutHandle);
    }
  }
}

function isTimeoutError(error: unknown): boolean {
  return error instanceof Error && error.message === "kernel_model_timeout";
}
