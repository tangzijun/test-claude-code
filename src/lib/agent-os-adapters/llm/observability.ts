export type AgentOsKernelModelErrorLogInput = {
  logger?: (...args: unknown[]) => void;
  stage: "decide_intent" | "build_draft" | "post_action";
  reason: "timeout" | "generation_failed";
  model?: string | null;
  error: unknown;
};

export function logAgentOsKernelModelError(
  input: AgentOsKernelModelErrorLogInput
) {
  const logger = input.logger ?? console.error;
  const payload = Object.fromEntries(
    Object.entries({
      stage: input.stage,
      reason: input.reason,
      model: input.model,
    }).filter(([, value]) => value != null)
  );

  logger("[agent-os][kernel-model] fallback:", payload, input.error);
}
