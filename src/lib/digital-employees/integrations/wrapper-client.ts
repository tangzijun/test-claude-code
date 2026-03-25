import type {
  ManagedIntegrationSetupSchema,
  ManagedIntegrationSetupStatus,
  ManagedIntegrationValidationResult,
} from "@/lib/digital-employees/integrations/contracts";
import { getManagedIntegrationFetch } from "@/lib/digital-employees/integrations/wrapper-client-runtime";
import type { ToolPromptContext } from "@/lib/digital-employees/os-types";

type WrapperSetupResult = {
  validation: ManagedIntegrationValidationResult;
  setupStatus: ManagedIntegrationSetupStatus;
};

type WrapperToolSummary = {
  toolKey: string;
  displayName: string;
  executionMode: "direct" | "draft_then_execute";
  kind: "deliver" | "read";
  riskLevel: ToolPromptContext["riskLevel"];
};

async function requestWrapper<T>(endpoint: string, path: string, init?: RequestInit): Promise<T> {
  const wrapperFetch = getManagedIntegrationFetch();
  const url = new URL(path, endpoint.endsWith("/") ? endpoint : `${endpoint}/`);
  const response = await wrapperFetch(url, init);

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(payload?.error ?? `Managed wrapper request failed: ${response.status}`);
  }

  return (await response.json()) as T;
}

export async function getManagedIntegrationSetupSchemaFromWrapper(endpoint: string) {
  return requestWrapper<ManagedIntegrationSetupSchema>(endpoint, "/managed-integration/setup-schema");
}

export async function getManagedIntegrationSetupStatusFromWrapper(endpoint: string) {
  return requestWrapper<ManagedIntegrationSetupStatus>(endpoint, "/managed-integration/setup-status");
}

export async function getManagedIntegrationToolsFromWrapper(endpoint: string) {
  const payload = await requestWrapper<{ tools: WrapperToolSummary[] }>(
    endpoint,
    "/managed-integration/tools"
  );

  return payload.tools;
}

export async function applyManagedIntegrationSetupThroughWrapper(input: {
  endpoint: string;
  config: Record<string, unknown>;
}) {
  return requestWrapper<WrapperSetupResult>(input.endpoint, "/managed-integration/apply-setup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      config: input.config,
    }),
  });
}

export async function recheckManagedIntegrationThroughWrapper(input: { endpoint: string }) {
  return requestWrapper<WrapperSetupResult>(input.endpoint, "/managed-integration/recheck", {
    method: "POST",
  });
}

export async function completeManagedIntegrationAuthorizationThroughWrapper(input: {
  endpoint: string;
  authorizationCode: string;
}) {
  return requestWrapper<WrapperSetupResult>(
    input.endpoint,
    "/managed-integration/complete-authorization",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        authorizationCode: input.authorizationCode,
      }),
    }
  );
}
