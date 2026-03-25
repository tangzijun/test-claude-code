export type PersonaPromptContext = {
  id: string;
  employeeId: string;
  name: string;
  identity: string;
  responsibilities: string[];
  focusAreas: string[];
  communicationStyle: Record<string, unknown>;
  adminRules: Record<string, unknown>;
  enabledTools: string[];
  memoryPreferences: Record<string, unknown>;
};

export type UserPromptContext = {
  userId: string;
  displayName?: string;
  relationshipToEmployee: "admin" | "member" | "unknown";
  permissions: string[];
};

export type ToolPromptContext = {
  name: string;
  purpose: string;
  riskLevel: "low" | "medium" | "high";
  mode: "read" | "write" | "draft_then_execute";
  whenToUse: string;
  doNotClaim: string;
};

export type MemoryPromptContext = {
  summaries: string[];
};

export type RuntimePromptContext = {
  currentGoal: string | null;
  currentTaskSummary: string | null;
  conversationSummary: string | null;
  triggerType: "conversation" | "task" | "event";
};

export type KernelMessageContext = {
  content: string;
  triggerType: "conversation" | "task" | "event";
};

export type KernelInput = {
  persona: PersonaPromptContext;
  user: UserPromptContext;
  tools: ToolPromptContext[];
  memory: MemoryPromptContext;
  runtime: RuntimePromptContext;
  message: KernelMessageContext;
};
