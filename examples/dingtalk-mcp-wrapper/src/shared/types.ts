export type InstallationState = "not_started" | "needs_config" | "needs_auth" | "ready" | "error";
export type HealthState = "unknown" | "ok" | "reauth_required" | "error";
export type NextAction = "fill_config" | "open_oauth" | "recheck" | "none";

export type IntegrationConfig = Record<string, string | undefined>;

export type DingTalkConfig = Partial<{
  agentId: string;
  appKey: string;
  appSecret: string;
}>;

export type SetupField = {
  key: string;
  label: string;
  type: "text" | "secret";
  required: boolean;
  description: string;
};

export type SetupStatus = {
  installationState: InstallationState;
  healthState: HealthState;
  missingFields: string[];
  nextAction: NextAction;
  actionLabel?: string;
  actionUrl?: string | null;
  message: string;
};

export type ValidationError = {
  field: string;
  message: string;
};

export type ValidationResult = {
  valid: boolean;
  errors: ValidationError[];
  grantedScopes: string[];
  healthState: Exclude<HealthState, "unknown">;
};

export type IntegrationToolSummary = {
  toolKey: string;
  displayName: string;
  kind: "deliver" | "read";
  riskLevel: "high" | "medium";
  executionMode: "draft_then_execute" | "direct";
};

export type IntegrationDescriptor = {
  integrationKey: string;
  displayName: string;
  description: string;
  integrationMode: "managed";
  installExperience: "guided";
  businessTools: string[];
  governanceTools: string[];
};

export type MessageSendInput = {
  target: string;
  content: string;
  messageType: "text";
};

export type MessageSendResult = {
  deliveryId: string;
  deliveredAt: string;
  summary: string;
};

export type ReportFetchInput = {
  target: string;
  date: string;
};

export type ReportFetchResult = {
  summary: string;
  reports: Array<{
    author: string;
    content: string;
    date: string;
  }>;
};
