export type AgentSnapshot = {
  id: string;
  status: "active" | "inactive";
  name?: string;
  defaultToolCapabilityIds: string[];
  metadata?: Record<string, unknown>;
};
