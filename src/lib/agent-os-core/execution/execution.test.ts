import { describe, expect, it } from "bun:test";
import { executeDraft } from "@/lib/agent-os-core/execution/draft-executor";
import { executeToolCapabilities } from "@/lib/agent-os-core/execution/tool-capability-executor";
import { enforceMemoryPolicy } from "@/lib/agent-os-core/policies/memory-policy";
import { enforceTaskPolicy } from "@/lib/agent-os-core/policies/task-policy";
import { enforceToolCapabilityPolicy } from "@/lib/agent-os-core/policies/tool-capability-policy";

describe("agent-os-core execution helpers", () => {
  it("keeps no-op drafts completed without side effects", async () => {
    const result = await executeDraft({
      draft: { type: "none" },
    });

    expect(result.status).toBe("completed");
    expect(result.summaryCode).toBe("conversation_understood");
    expect(result.usedToolCapabilityCodes).toEqual([]);
  });

  it("returns created for task drafts", async () => {
    const result = await executeDraft({
      draft: {
        type: "task",
        task: {
          goal: "send summary to Alice",
          targetContactId: "contact:alice",
          requiredToolCapabilityCodes: [],
        },
      },
    });

    expect(result.status).toBe("completed");
    expect(result.summaryCode).toBe("task_created");
    expect(result.affectedContactId).toBe("contact:alice");
  });

  it("provides pass-through defaults for policy and tool executor stubs", async () => {
    expect(enforceTaskPolicy()).toEqual({ allowed: true });
    expect(enforceMemoryPolicy()).toEqual({ allowed: true });
    expect(enforceToolCapabilityPolicy()).toEqual({ allowed: true });
    expect(await executeToolCapabilities([])).toEqual([]);
  });
});
