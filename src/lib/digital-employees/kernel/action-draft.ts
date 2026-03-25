import { generateObject } from "ai";
import { gateway } from "@/lib/ai/gateway";
import type { KernelInput } from "@/lib/digital-employees/os-types";
import { buildDigitalEmployeeSystemPrompt } from "@/lib/digital-employees/os-prompts/build-system-prompt";
import {
  IdentityUpdateDraftSchema,
  TaskDelegationDraftSchema,
  type IdentityUpdateDraft,
  type TaskDelegationDraft,
} from "@/lib/digital-employees/os-protocols";

const DEFAULT_DIGITAL_EMPLOYEE_KERNEL_MODEL =
  process.env.DIGITAL_EMPLOYEE_KERNEL_MODEL || "anthropic/claude-sonnet-4-6";

export type IdentityDraftExecutor = (params: {
  systemPrompt: string;
  message: string;
}) => Promise<IdentityUpdateDraft>;

export type TaskDraftExecutor = (params: {
  systemPrompt: string;
  message: string;
}) => Promise<TaskDelegationDraft>;

type DraftIdentityUpdateOptions = {
  executor?: IdentityDraftExecutor;
};

type DraftTaskDelegationOptions = {
  executor?: TaskDraftExecutor;
};

export async function draftIdentityUpdate(
  input: KernelInput,
  options: DraftIdentityUpdateOptions = {}
): Promise<IdentityUpdateDraft> {
  const systemPrompt = await buildDigitalEmployeeSystemPrompt(input);
  const executor = options.executor ?? defaultIdentityDraftExecutor;

  try {
    return IdentityUpdateDraftSchema.parse(
      await executor({
        systemPrompt,
        message: input.message.content,
      })
    );
  } catch {
    return draftIdentityUpdateByRules(input);
  }
}

function draftIdentityUpdateByRules(input: KernelInput): IdentityUpdateDraft {
  const message = input.message.content;
  const currentResponsibilities = input.persona.responsibilities;

  const explicitIdentityMatch =
    message.match(/身份改成([^，。；,.]+)(?:[，。；,.].*)?$/)?.[1]?.trim() ??
    message.match(/身份叫([^，。；,.]+)(?:[，。；,.].*)?$/)?.[1]?.trim();

  const identity = explicitIdentityMatch
    ? explicitIdentityMatch
    : message.includes("组织运营观察员")
      ? "组织运营观察员"
      : message.includes("销售管理助理")
        ? "销售管理助理"
        : undefined;

  const responsibilityMatch = message.match(/职责(?:增加|新增|添加|加上?)(.+)$/);
  const appendedResponsibility = responsibilityMatch?.[1]?.trim();
  const responsibilities = appendedResponsibility
    ? Array.from(new Set([...currentResponsibilities, appendedResponsibility]))
    : undefined;

  const focusAreas = message.includes("团队趋势")
    ? ["团队趋势"]
    : message.includes("组织趋势")
      ? ["组织趋势"]
      : undefined;

  return IdentityUpdateDraftSchema.parse({
    patch: {
      ...(identity ? { identity } : {}),
      ...(responsibilities ? { responsibilities } : {}),
      ...(focusAreas ? { focusAreas } : {}),
    },
    missingFields: identity || responsibilities || focusAreas ? [] : ["identity_or_focus"],
    readyToExecute: Boolean(identity || responsibilities || focusAreas),
  });
}

export async function draftTaskDelegation(
  input: KernelInput,
  options: DraftTaskDelegationOptions = {}
): Promise<TaskDelegationDraft> {
  const systemPrompt = await buildDigitalEmployeeSystemPrompt(input);
  const executor = options.executor ?? defaultTaskDraftExecutor;

  try {
    return TaskDelegationDraftSchema.parse(
      await executor({
        systemPrompt,
        message: input.message.content,
      })
    );
  } catch {
    return draftTaskDelegationByRules(input);
  }
}

function draftTaskDelegationByRules(input: KernelInput): TaskDelegationDraft {
  const message = input.message.content;
  const operation = /改成|改到|改为/.test(message) ? "update" : "create";
  const schedule = extractTaskScheduleExpression(message);
  const targetAudience = message.includes("老板") ? ["boss"] : [];
  const deliveryChannel = message.includes("邮件") || message.includes("发")
    ? "email"
    : "unknown";

  return TaskDelegationDraftSchema.parse({
    operation,
    taskType: "scheduled_insight_report",
    goal: message,
    schedule,
    targetAudience,
    deliveryChannel,
    contentScope: ["org_summary"],
    toolRequirements: deliveryChannel === "email" ? ["email.send"] : [],
    missingFields:
      operation === "update"
        ? schedule
          ? []
          : ["schedule"]
        : schedule && targetAudience.length > 0
          ? []
          : ["schedule_or_audience"],
    readyToExecute:
      operation === "update"
        ? Boolean(schedule)
        : Boolean(schedule && targetAudience.length > 0),
  });
}

async function defaultIdentityDraftExecutor(params: {
  systemPrompt: string;
  message: string;
}): Promise<IdentityUpdateDraft> {
  const result = await generateObject({
    model: gateway(DEFAULT_DIGITAL_EMPLOYEE_KERNEL_MODEL),
    schema: IdentityUpdateDraftSchema,
    system: params.systemPrompt,
    prompt: [
      "你正在执行 Agent OS 的 Phase 2：Identity Update Draft。",
      "只输出 Persona 修改草稿，不要输出解释文字。",
      "如果消息不足以安全修改 Persona，请返回 missingFields 并设置 readyToExecute=false。",
      `当前消息：${params.message}`,
    ].join("\n"),
  });

  return result.object;
}

async function defaultTaskDraftExecutor(params: {
  systemPrompt: string;
  message: string;
}): Promise<TaskDelegationDraft> {
  const result = await generateObject({
    model: gateway(DEFAULT_DIGITAL_EMPLOYEE_KERNEL_MODEL),
    schema: TaskDelegationDraftSchema,
    system: params.systemPrompt,
    prompt: [
      "你正在执行 Agent OS 的 Phase 2：Task Delegation Draft。",
      "只输出长期任务草稿，不要输出解释文字。",
      "如果消息不足以创建或更新任务，请返回 missingFields 并设置 readyToExecute=false。",
      `当前消息：${params.message}`,
    ].join("\n"),
  });

  return result.object;
}

function extractTaskScheduleExpression(message: string) {
  if (!message.includes("每天")) {
    return null;
  }

  const matches = Array.from(
    message.matchAll(/(早上|上午|中午|下午|晚上)?\s*(\d{1,2})点/g)
  );
  const lastMatch = matches.at(-1);
  if (!lastMatch) {
    return null;
  }

  const dayPart = lastMatch[1] ?? "";
  const rawHour = Number.parseInt(lastMatch[2] ?? "", 10);
  if (!Number.isFinite(rawHour) || rawHour < 0 || rawHour > 23) {
    return null;
  }

  let normalizedHour = rawHour;
  if ((dayPart === "晚上" || dayPart === "下午") && rawHour < 12) {
    normalizedHour = rawHour + 12;
  } else if (!dayPart && rawHour === 12) {
    normalizedHour = 0;
  }

  return `daily@${normalizedHour.toString().padStart(2, "0")}:00`;
}
