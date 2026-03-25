import { afterEach, describe, expect, it } from "bun:test";
import { getAgentOsKernelModelConfig } from "@/lib/agent-os-adapters/llm";

const originalModel = process.env.AGENT_OS_KERNEL_MODEL;
const originalTimeout = process.env.AGENT_OS_KERNEL_TIMEOUT_MS;

describe("agent os kernel model config", () => {
  afterEach(() => {
    if (originalModel === undefined) {
      delete process.env.AGENT_OS_KERNEL_MODEL;
    } else {
      process.env.AGENT_OS_KERNEL_MODEL = originalModel;
    }

    if (originalTimeout === undefined) {
      delete process.env.AGENT_OS_KERNEL_TIMEOUT_MS;
    } else {
      process.env.AGENT_OS_KERNEL_TIMEOUT_MS = originalTimeout;
    }
  });

  it("uses defaults when env is not set", () => {
    delete process.env.AGENT_OS_KERNEL_MODEL;
    delete process.env.AGENT_OS_KERNEL_TIMEOUT_MS;

    expect(getAgentOsKernelModelConfig()).toEqual({
      model: "anthropic/claude-sonnet-4-6",
      timeoutMs: 5000,
    });
  });

  it("uses env overrides when valid", () => {
    process.env.AGENT_OS_KERNEL_MODEL = "openai/gpt-5.4";
    process.env.AGENT_OS_KERNEL_TIMEOUT_MS = "1200";

    expect(getAgentOsKernelModelConfig()).toEqual({
      model: "openai/gpt-5.4",
      timeoutMs: 1200,
    });
  });
});
