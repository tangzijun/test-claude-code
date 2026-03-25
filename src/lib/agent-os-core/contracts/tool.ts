export type ToolCapability = {
  id: string;
  code: string;
  kind: "read" | "write" | "deliver";
  purpose: string;
  requiredTargetFields?: string[];
  constraints?: Record<string, unknown>;
};
