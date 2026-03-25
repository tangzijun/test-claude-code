import { findDigitalEmployeeToolDefinition } from "@/lib/digital-employees/tools/registry";

export type ExecuteDigitalEmployeeToolInput = {
  toolKey: string;
  employeeId: string;
  taskId?: string | null;
  runId?: string | null;
  triggeredBy: string | null;
  triggeredAt: Date;
  payload: Record<string, unknown>;
  governance?: {
    status: "allow_execute" | "draft_only" | "forbidden";
    installationId?: string;
    reason?: string;
  };
};

export type ExecuteDigitalEmployeeToolResult = {
  status: "completed" | "blocked";
  summary: string;
  payload: Record<string, unknown> | null;
};

export type DigitalEmployeeAdapterToolExecutor = (
  input: ExecuteDigitalEmployeeToolInput
) => Promise<ExecuteDigitalEmployeeToolResult>;

const adapterToolExecutors = new Map<string, DigitalEmployeeAdapterToolExecutor>();

export function registerDigitalEmployeeAdapterToolExecutor(
  toolKey: string,
  executor: DigitalEmployeeAdapterToolExecutor
) {
  adapterToolExecutors.set(toolKey, executor);
}

export function resetDigitalEmployeeAdapterToolExecutors() {
  adapterToolExecutors.clear();
}

export async function executeDigitalEmployeeTool(
  input: ExecuteDigitalEmployeeToolInput
): Promise<ExecuteDigitalEmployeeToolResult> {
  const tool = findDigitalEmployeeToolDefinition(input.toolKey);
  if (!tool) {
    return {
      status: "blocked",
      summary: "Unknown tool",
      payload: null,
    };
  }

  if (input.governance?.status === "draft_only") {
    return {
      status: "blocked",
      summary: "Tool requires draft approval before execution",
      payload: input.governance.installationId
        ? {
            installationId: input.governance.installationId,
          }
        : null,
    };
  }

  if (input.governance?.status === "forbidden") {
    return {
      status: "blocked",
      summary: input.governance.reason ?? "Tool execution is forbidden",
      payload: null,
    };
  }

  if (tool.providerType === "adapter") {
    const executor = adapterToolExecutors.get(input.toolKey);
    if (!executor) {
      throw new Error(
        `digital employee adapter tool executor not configured for "${input.toolKey}"`
      );
    }

    return executor(input);
  }

  throw new Error(
    `digital employee tool executor does not support provider type "${tool.providerType}" yet`
  );
}
