export type AgentOsKernelModelConfig = {
  model: string;
  timeoutMs: number;
};

const DEFAULT_AGENT_OS_KERNEL_MODEL = "anthropic/claude-sonnet-4-6";
const DEFAULT_AGENT_OS_KERNEL_TIMEOUT_MS = 5000;

export function getAgentOsKernelModelConfig(): AgentOsKernelModelConfig {
  const timeoutCandidate = Number.parseInt(
    process.env.AGENT_OS_KERNEL_TIMEOUT_MS ?? "",
    10
  );

  return {
    model: process.env.AGENT_OS_KERNEL_MODEL || DEFAULT_AGENT_OS_KERNEL_MODEL,
    timeoutMs:
      Number.isFinite(timeoutCandidate) && timeoutCandidate > 0
        ? timeoutCandidate
        : DEFAULT_AGENT_OS_KERNEL_TIMEOUT_MS,
  };
}
