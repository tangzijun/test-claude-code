export type AgentSummaryCardReadModel = {
  id: string;
  name: string;
  summary: string | null;
  status: string;
  contactCount: number;
  taskCount: number;
  lastActivityAt: Date | null;
};
