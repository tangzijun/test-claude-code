import {
  createAiSdkKernelModelAdapter,
  type AgentOsKernelModelConfig,
  type AiSdkKernelModelAdapterOptions,
} from "@/lib/agent-os-adapters/llm";
import type { AgentOsObservabilityPort } from "@/lib/agent-os-application";
import type { KernelModelPort } from "@/lib/agent-os-core/contracts";
import { agentOsDb } from "./agent-os-db";
import { createDrizzleContactManagementAdapter } from "./contact-management-drizzle-adapter";
import { createDrizzleAgentApiKeyAdapter } from "./agent-api-key-drizzle-adapter";
import { createDrizzleContactDirectoryAdapter } from "./contact-directory-drizzle-adapter";
import { createDrizzleMessageRecordAdapter } from "./message-record-drizzle-adapter";
import { createDrizzleMessageQueryAdapter } from "./message-query-drizzle-adapter";
import { createDrizzleMemoryCommandAdapter } from "./memory-command-drizzle-adapter";
import { createDrizzleAgentOsManagedIntegrationsAdapter } from "./agent-os-managed-integrations-drizzle-adapter";
import { createDrizzleRunRecordAdapter } from "./run-record-drizzle-adapter";
import { createDrizzleRuntimeContextAdapter } from "./runtime-context-drizzle-adapter";
import { createDrizzleTaskCommandAdapter } from "./task-command-drizzle-adapter";

type DrizzleDatabase = Pick<typeof agentOsDb, "select" | "insert" | "update">;

export type DrizzleAgentOsAdapterSetOptions = {
  kernelModel?: KernelModelPort;
  kernelModelConfig?: Partial<AgentOsKernelModelConfig>;
  observability?: AgentOsObservabilityPort;
  onKernelModelError?: AiSdkKernelModelAdapterOptions["onKernelModelError"];
  kernelModelLogger?: AiSdkKernelModelAdapterOptions["logger"];
};

export function createDrizzleAgentOsAdapterSet(
  database: DrizzleDatabase = agentOsDb,
  options: DrizzleAgentOsAdapterSetOptions = {}
) {
  const resolvedKernelModelConfig = options.kernelModelConfig;

  return {
    runtimeContext: createDrizzleRuntimeContextAdapter(database),
    contactDirectory: createDrizzleContactDirectoryAdapter(database),
    kernelModel:
      options.kernelModel ??
      createAiSdkKernelModelAdapter({
        model: resolvedKernelModelConfig?.model,
        timeoutMs: resolvedKernelModelConfig?.timeoutMs,
        logger: options.kernelModelLogger,
        onKernelModelError: (input) => {
          options.onKernelModelError?.(input);
          options.observability?.recordKernelModelFallback({
            ...input,
            model: resolvedKernelModelConfig?.model ?? null,
          });
        },
      }),
    observability: options.observability
      ? {
          recordRuntimeBlocked: (
            input: Parameters<
              NonNullable<AgentOsObservabilityPort["recordRuntimeBlocked"]>
            >[0]
          ) =>
            options.observability?.recordRuntimeBlocked(input),
          recordContactResolutionOutcome: (
            input: Parameters<
              NonNullable<
                AgentOsObservabilityPort["recordContactResolutionOutcome"]
              >
            >[0]
          ) =>
            options.observability?.recordContactResolutionOutcome(input),
        }
      : undefined,
    taskCommand: createDrizzleTaskCommandAdapter(database),
    runRecord: createDrizzleRunRecordAdapter(database),
    memoryCommand: createDrizzleMemoryCommandAdapter(database),
    messageRecord: createDrizzleMessageRecordAdapter(database),
    messageQuery: createDrizzleMessageQueryAdapter(database),
    managedIntegrations: createDrizzleAgentOsManagedIntegrationsAdapter(database),
  };
}

export { createDrizzleContactManagementAdapter } from "./contact-management-drizzle-adapter";
export { createDrizzleAgentApiKeyAdapter } from "./agent-api-key-drizzle-adapter";
export { createDrizzleAgentOsManagementQueryAdapter } from "./agent-os-management-query-drizzle-adapter";
export { createDrizzleRuntimeContextAdapter } from "./runtime-context-drizzle-adapter";
export { createDrizzleContactDirectoryAdapter } from "./contact-directory-drizzle-adapter";
export { createDrizzleTaskCommandAdapter } from "./task-command-drizzle-adapter";
export { createDrizzleRunRecordAdapter } from "./run-record-drizzle-adapter";
export { createDrizzleMemoryCommandAdapter } from "./memory-command-drizzle-adapter";
export { createDrizzleMessageRecordAdapter } from "./message-record-drizzle-adapter";
export { createDrizzleMessageQueryAdapter } from "./message-query-drizzle-adapter";
export { createDrizzleAgentOsManagedIntegrationsAdapter } from "./agent-os-managed-integrations-drizzle-adapter";
