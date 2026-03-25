import { generateObject } from "ai";
import { gateway } from "@/lib/ai/gateway";
import type { KernelInput } from "@/lib/digital-employees/os-types";
import { buildDigitalEmployeeSystemPrompt } from "@/lib/digital-employees/os-prompts/build-system-prompt";
import {
  IntentDecisionSchema,
  type IntentDecision,
} from "@/lib/digital-employees/os-protocols";

const DEFAULT_DIGITAL_EMPLOYEE_KERNEL_MODEL =
  process.env.DIGITAL_EMPLOYEE_KERNEL_MODEL || "anthropic/claude-sonnet-4-6";

export type IntentDecisionExecutor = (params: {
  systemPrompt: string;
  message: string;
}) => Promise<IntentDecision>;

type DecideIntentOptions = {
  executor?: IntentDecisionExecutor;
};

export async function decideIntent(
  input: KernelInput,
  options: DecideIntentOptions = {}
): Promise<IntentDecision> {
  const systemPrompt = await buildDigitalEmployeeSystemPrompt(input);
  const executor = options.executor ?? defaultIntentDecisionExecutor;

  try {
    return IntentDecisionSchema.parse(
      await executor({
        systemPrompt,
        message: input.message.content,
      })
    );
  } catch {
    return decideIntentByRules(input);
  }
}

function decideIntentByRules(input: KernelInput): IntentDecision {
  const message = input.message.content;
  const isAdmin = input.user.relationshipToEmployee === "admin";

  const looksLikeTask =
    /每天|每周|每月|定时|晚上|早上|发.*报告|发送.*报告/.test(message);
  const looksLikeIdentity =
    /身份改成|身份叫|你现在是|职责|关注/.test(message);

  if (looksLikeIdentity) {
    return IntentDecisionSchema.parse({
      intentType: "identity_update",
      confidence: 0.88,
      requiresAdmin: true,
      requiresClarification: false,
      clarificationQuestion: null,
      needsTools: false,
      needsMemory: true,
      riskLevel: "medium",
      proposedAction: isAdmin ? "draft_identity_update" : null,
    });
  }

  if (looksLikeTask) {
    return IntentDecisionSchema.parse({
      intentType: "task_create_or_update",
      confidence: 0.92,
      requiresAdmin: true,
      requiresClarification: false,
      clarificationQuestion: null,
      needsTools: true,
      needsMemory: true,
      riskLevel: "medium",
      proposedAction: isAdmin ? "draft_task_delegation" : null,
    });
  }

  return IntentDecisionSchema.parse({
    intentType: "conversation",
    confidence: 0.76,
    requiresAdmin: false,
    requiresClarification: false,
    clarificationQuestion: null,
    needsTools: false,
    needsMemory: false,
    riskLevel: "low",
    proposedAction: "answer_directly",
  });
}

async function defaultIntentDecisionExecutor(params: {
  systemPrompt: string;
  message: string;
}): Promise<IntentDecision> {
  const result = await generateObject({
    model: gateway(DEFAULT_DIGITAL_EMPLOYEE_KERNEL_MODEL),
    schema: IntentDecisionSchema,
    system: params.systemPrompt,
    prompt: [
      "你正在执行 Agent OS 的 Phase 1：Intent Decision。",
      "只判断当前消息的主意图与推进要求，不要生成任务草稿或 Persona patch。",
      "如果当前消息更像管理数字员工的请求，应优先在 identity_update 与 task_create_or_update 中选择最合适的一项。",
      `当前消息：${params.message}`,
    ].join("\n"),
  });

  return result.object;
}
