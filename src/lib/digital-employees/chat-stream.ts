import { streamText } from "ai";
import { gateway } from "@/lib/ai/gateway";
import type { ChatResult } from "@/lib/digital-employees/chat-messages";
import { buildDigitalEmployeeAssistantDescription } from "@/lib/digital-employees/chat-messages";

const DEFAULT_DIGITAL_EMPLOYEE_CHAT_MODEL =
  process.env.DIGITAL_EMPLOYEE_CHAT_MODEL || "anthropic/claude-sonnet-4-6";

function buildAssistantStreamPrompt(input: {
  requestMessage: string;
  result: ChatResult;
}) {
  const truthState = input.result.truthState?.state ?? "已理解";
  const truthReason = input.result.truthState?.reason ?? "我已记录这次请求。";
  const resultSummary =
    input.result.executionResult?.summary ??
    input.result.run?.resultSummary ??
    truthReason;

  return [
    "你是企业数字员工，正在对当前用户消息做一次聊天式回复。",
    "输出要求：",
    "1. 只输出给用户看的自然语言正文。",
    "2. 保持简洁，1到3句。",
    "3. 不要输出标题、标签、JSON、Markdown列表。",
    "4. 不要重复系统内部术语，例如 truthState、draft、payload。",
    "5. 如果当前请求进入待确认阶段，要明确告诉用户下一步可以怎么回复。",
    "",
    `用户消息：${input.requestMessage}`,
    `当前处理状态：${truthState}`,
    `当前处理结论：${resultSummary}`,
  ].join("\n");
}

export async function* streamDigitalEmployeeAssistantText(input: {
  requestMessage: string;
  result: ChatResult;
}) {
  try {
    const result = streamText({
      model: gateway(DEFAULT_DIGITAL_EMPLOYEE_CHAT_MODEL),
      system: "你是一个持续协作中的企业数字员工，回复要像即时对话，不像系统日志。",
      prompt: buildAssistantStreamPrompt(input),
    });

    for await (const chunk of result.textStream) {
      if (chunk) {
        yield chunk;
      }
    }
  } catch {
    yield buildDigitalEmployeeAssistantDescription(input.result);
  }
}
