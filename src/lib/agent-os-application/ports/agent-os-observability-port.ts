export type AgentOsObservabilityPort = {
  recordKernelModelFallback(input: {
    stage: "decide_intent" | "build_draft" | "post_action";
    reason: "timeout" | "generation_failed";
    model?: string | null;
    error: unknown;
  }): void | Promise<void>;
  recordRuntimeBlocked(input: {
    agentId: string;
    currentContactId: string;
    intentType: string;
    reasonCode: string;
    runStatus: "blocked" | "awaiting_clarification" | "failed";
  }): void | Promise<void>;
  recordContactResolutionOutcome(input: {
    currentContactId: string;
    intentType: string;
    resolutionStatus: string;
    targets: Array<{
      id: string;
      name: string;
    }>;
  }): void | Promise<void>;
};
