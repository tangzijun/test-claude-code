import type { RunOutcome } from "@/lib/agent-os-core/contracts";

export type MessageRecordPort = {
  recordInteraction(input: {
    agentId: string;
    currentContactId: string;
    userMessage: {
      content: string;
    };
    outcome: RunOutcome;
  }): Promise<void>;
};
