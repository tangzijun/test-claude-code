import { describe, expect, it } from "bun:test";
import * as kernel from "@/lib/agent-os-core/kernel";
import * as runtime from "@/lib/agent-os-core/runtime";
import * as policies from "@/lib/agent-os-core/policies";
import * as resolvers from "@/lib/agent-os-core/resolvers";
import * as execution from "@/lib/agent-os-core/execution";

describe("agent-os-core module exports", () => {
  it("exports the kernel entry points", () => {
    expect(typeof kernel.decideIntent).toBe("function");
    expect(typeof kernel.buildDraft).toBe("function");
    expect(typeof kernel.postAction).toBe("function");
  });

  it("exports the runtime entry point", () => {
    expect(typeof runtime.runAgentOsRuntime).toBe("function");
  });

  it("exports supporting policy, resolver, and execution modules", () => {
    expect(typeof policies.enforceContactAccessPolicy).toBe("function");
    expect(typeof policies.enforceTaskPolicy).toBe("function");
    expect(typeof policies.enforceMemoryPolicy).toBe("function");
    expect(typeof policies.enforceToolCapabilityPolicy).toBe("function");
    expect(typeof resolvers.resolveContacts).toBe("function");
    expect(typeof execution.executeDraft).toBe("function");
    expect(typeof execution.executeToolCapabilities).toBe("function");
  });
});
