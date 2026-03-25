import type { ResolvedTargetContact } from "@/lib/agent-os-core/contracts";

export type ContactDirectoryPort = {
  findByName(input: {
    agentId: string;
    query: string;
  }): Promise<ResolvedTargetContact[]>;
};
