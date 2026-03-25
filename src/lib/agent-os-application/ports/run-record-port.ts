import type { RunOutcome } from "@/lib/agent-os-core/contracts";

export type RunRecordPort = {
  record(input: {
    agentId: string;
    currentContactId: string;
    outcome: RunOutcome;
  }): Promise<void>;
};
