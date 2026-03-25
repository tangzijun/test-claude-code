import type { AgentOsObservabilityPort } from "@/lib/agent-os-application";
import { logAgentOsKernelModelError } from "@/lib/agent-os-adapters/llm";

export type ConsoleAgentOsObservabilityAdapterOptions = {
  logger?: (...args: unknown[]) => void;
};

export function createConsoleAgentOsObservabilityAdapter(
  options: ConsoleAgentOsObservabilityAdapterOptions = {}
): AgentOsObservabilityPort {
  return {
    recordKernelModelFallback(input) {
      logAgentOsKernelModelError({
        logger: options.logger,
        ...input,
      });
    },
    recordRuntimeBlocked(input) {
      const logger = options.logger ?? console.error;
      logger("[agent-os][runtime] blocked:", input);
    },
    recordContactResolutionOutcome(input) {
      const logger = options.logger ?? console.error;
      logger("[agent-os][contacts] resolution:", input);
    },
  };
}
