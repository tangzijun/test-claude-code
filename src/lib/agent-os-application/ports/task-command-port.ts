import type { TaskDraft } from "@/lib/agent-os-core/contracts";

export type TaskCommandPort = {
  createTask(input: {
    agentId: string;
    currentContactId: string;
    draft: TaskDraft;
  }): Promise<{ taskId: string }>;
};
