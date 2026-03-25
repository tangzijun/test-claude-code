import { describe, expect, it, mock } from "bun:test";
import { createConsoleAgentOsObservabilityAdapter } from "@/lib/agent-os-adapters";

describe("console agent os observability adapter", () => {
  it("logs kernel model fallback events through the provided logger", () => {
    const logger = mock(() => undefined);
    const adapter = createConsoleAgentOsObservabilityAdapter({ logger });

    adapter.recordKernelModelFallback({
      stage: "build_draft",
      reason: "timeout",
      model: "test/model",
      error: new Error("boom"),
    });

    expect(logger).toHaveBeenCalledTimes(1);
    expect(logger.mock.calls[0]?.[0]).toBe("[agent-os][kernel-model] fallback:");
    expect(logger.mock.calls[0]?.[1]).toEqual({
      stage: "build_draft",
      reason: "timeout",
      model: "test/model",
    });
    expect(logger.mock.calls[0]?.[2]).toBeInstanceOf(Error);
  });

  it("logs runtime blocked events through the provided logger", () => {
    const logger = mock(() => undefined);
    const adapter = createConsoleAgentOsObservabilityAdapter({ logger });

    adapter.recordRuntimeBlocked({
      agentId: "agent_1",
      currentContactId: "contact_1",
      intentType: "task_create",
      reasonCode: "contact_target_forbidden",
      runStatus: "blocked",
    });

    expect(logger).toHaveBeenCalledTimes(1);
    expect(logger.mock.calls[0]?.[0]).toBe("[agent-os][runtime] blocked:");
    expect(logger.mock.calls[0]?.[1]).toEqual({
      agentId: "agent_1",
      currentContactId: "contact_1",
      intentType: "task_create",
      reasonCode: "contact_target_forbidden",
      runStatus: "blocked",
    });
  });

  it("logs contact resolution events through the provided logger", () => {
    const logger = mock(() => undefined);
    const adapter = createConsoleAgentOsObservabilityAdapter({ logger });

    adapter.recordContactResolutionOutcome({
      currentContactId: "contact_1",
      intentType: "task_create",
      resolutionStatus: "resolved",
      targets: [{ id: "contact_2", name: "Bob" }],
    });

    expect(logger).toHaveBeenCalledTimes(1);
    expect(logger.mock.calls[0]?.[0]).toBe("[agent-os][contacts] resolution:");
    expect(logger.mock.calls[0]?.[1]).toEqual({
      currentContactId: "contact_1",
      intentType: "task_create",
      resolutionStatus: "resolved",
      targets: [{ id: "contact_2", name: "Bob" }],
    });
  });
});
