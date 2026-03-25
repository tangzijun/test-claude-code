import { describe, expect, it, mock } from "bun:test";
import { logAgentOsKernelModelError } from "@/lib/agent-os-adapters/llm";

describe("agent os kernel model observability", () => {
  it("logs structured fallback context", () => {
    const logger = mock(() => undefined);

    logAgentOsKernelModelError({
      logger,
      stage: "build_draft",
      reason: "timeout",
      model: "openai/gpt-5.4",
      error: new Error("kernel_model_timeout"),
    });

    expect(logger).toHaveBeenCalledTimes(1);
    expect(logger.mock.calls[0]?.[0]).toBe("[agent-os][kernel-model] fallback:");
    expect(logger.mock.calls[0]?.[1]).toEqual({
      stage: "build_draft",
      reason: "timeout",
      model: "openai/gpt-5.4",
    });
    expect(logger.mock.calls[0]?.[2]).toBeInstanceOf(Error);
  });
});
