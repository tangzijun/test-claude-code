import { readFile } from "node:fs/promises";
import path from "node:path";
import type { KernelInput, ToolPromptContext } from "@/lib/digital-employees/os-types";

const CORE_PROMPT_PATH = path.join(
  process.cwd(),
  "src/lib/digital-employees/os-prompts/core.md"
);

function renderTool(tool: ToolPromptContext) {
  return [
    `- name: ${tool.name}`,
    `  purpose: ${tool.purpose}`,
    `  riskLevel: ${tool.riskLevel}`,
    `  mode: ${tool.mode}`,
    `  whenToUse: ${tool.whenToUse}`,
    `  doNotClaim: ${tool.doNotClaim}`,
  ].join("\n");
}

export async function buildDigitalEmployeeSystemPrompt(
  input: KernelInput
): Promise<string> {
  const corePrompt = await readFile(CORE_PROMPT_PATH, "utf8");

  return [
    corePrompt.trim(),
    "## Persona",
    `name: ${input.persona.name}`,
    `identity: ${input.persona.identity}`,
    `responsibilities: ${input.persona.responsibilities.join(" | ")}`,
    `focusAreas: ${input.persona.focusAreas.join(" | ")}`,
    `communicationStyle: ${JSON.stringify(input.persona.communicationStyle)}`,
    `adminRules: ${JSON.stringify(input.persona.adminRules)}`,
    `enabledTools: ${input.persona.enabledTools.join(" | ")}`,
    `memoryPreferences: ${JSON.stringify(input.persona.memoryPreferences)}`,
    "## Current User",
    `userId: ${input.user.userId}`,
    `displayName: ${input.user.displayName ?? ""}`,
    `relationshipToEmployee: ${input.user.relationshipToEmployee}`,
    `permissions: ${input.user.permissions.join(" | ")}`,
    "## Tool Capabilities",
    input.tools.map(renderTool).join("\n"),
    "## Memory Summary",
    input.memory.summaries.length > 0
      ? input.memory.summaries.map((item) => `- ${item}`).join("\n")
      : "- none",
    "## Runtime Context",
    `currentGoal: ${input.runtime.currentGoal ?? ""}`,
    `currentTaskSummary: ${input.runtime.currentTaskSummary ?? ""}`,
    `conversationSummary: ${input.runtime.conversationSummary ?? ""}`,
    `triggerType: ${input.runtime.triggerType}`,
    `message: ${input.message.content}`,
  ].join("\n\n");
}
