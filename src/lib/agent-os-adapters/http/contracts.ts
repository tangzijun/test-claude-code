import type {
  installAgentIntegration,
  listAgentIntegrations,
  recheckAgentIntegration,
  listMessageInteractionHistory,
  runMessageInteraction,
  updateAgentToolBinding,
} from "@/lib/agent-os-application";

export type AgentOsRouteParams = {
  agentId: string;
};

export type AgentOsContactRouteParams = AgentOsRouteParams & {
  contactId: string;
};

export type AgentOsApiKeyRouteParams = AgentOsRouteParams & {
  keyId: string;
};

export type AgentOsIntegrationRouteParams = AgentOsRouteParams & {
  integrationId: string;
};

export type AgentOsIntegrationToolRouteParams = AgentOsIntegrationRouteParams & {
  toolId: string;
};

export type AgentOsErrorCode =
  | "invalid_request"
  | "unauthorized"
  | "forbidden"
  | "not_found";

export type AgentOsErrorResponse = {
  ok: false;
  error: AgentOsErrorCode;
  message?: string;
};

export type AgentOsUnauthorizedResponse = {
  error: "Unauthorized";
};

export type AgentOsForbiddenResponse = {
  error: "Forbidden";
};

export type AgentOsNotFoundResponse = {
  error: "Not Found";
};

export type RunMessageRequestBody = {
  content: string;
};

export type RunMessageResponseBody = {
  ok: true;
  outcome: Awaited<ReturnType<typeof runMessageInteraction>>["outcome"];
};

export type RunMessageRouteResponseBody =
  | RunMessageResponseBody
  | AgentOsErrorResponse;

export type ListMessagesResponseBody = {
  ok: true;
  messages: Awaited<ReturnType<typeof listMessageInteractionHistory>>["messages"];
};

export type ListMessagesRouteResponseBody =
  | ListMessagesResponseBody
  | AgentOsErrorResponse;

export type ContactPermissionCode =
  | "chat_use_self"
  | "memory_use_self"
  | "task_create_self"
  | "target_other_contacts"
  | "view_other_contacts";

export type AgentOsContactBody = {
  name?: string;
  status?: string;
  notes?: string | null;
  metadata?: Record<string, unknown> | null;
  permissions?: ContactPermissionCode[];
};

export type AgentOsContactRecord = {
  id: string;
  agentId: string;
  name: string;
  status: string;
  notes: string | null;
  permissions: ContactPermissionCode[];
  metadata: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
};

export type ListContactsResponseBody = {
  ok: true;
  list: AgentOsContactRecord[];
};

export type ContactResponseBody = {
  ok: true;
  item: AgentOsContactRecord;
};

export type AgentOsApiKeyCreateBody = {
  name?: string;
  expiresAt?: string | null;
};

export type AgentOsApiKeyRecord = {
  id: string;
  name: string;
  keyPrefix: string;
  status: string;
  lastUsedAt: Date | null;
  expiresAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type ListAgentApiKeysResponseBody = {
  ok: true;
  list: AgentOsApiKeyRecord[];
};

export type CreateAgentApiKeyResponseBody = {
  ok: true;
  item: {
    id: string;
    plainTextKey: string;
    keyPrefix: string;
    expiresAt: Date | null;
  };
};

export type RevokeAgentApiKeyResponseBody = {
  ok: true;
};

export type AgentOsIntegrationInstallBody = {
  integrationKey?: string;
  config?: Record<string, unknown>;
};

export type AgentOsToolBindingPatchBody = {
  status?: string;
  executionPolicy?: string;
  triggerPolicy?: string;
};

export type AgentOsIntegrationRecord =
  Awaited<ReturnType<typeof listAgentIntegrations>>["integrations"][number];

export type ListAgentIntegrationsResponseBody = {
  ok: true;
  list: AgentOsIntegrationRecord[];
};

export type GetAgentIntegrationResponseBody = {
  ok: true;
  item: AgentOsIntegrationRecord;
};

export type InstallAgentIntegrationResponseBody = {
  ok: true;
  item: Awaited<ReturnType<typeof installAgentIntegration>>;
};

export type RecheckAgentIntegrationResponseBody = {
  ok: true;
  item: Awaited<ReturnType<typeof recheckAgentIntegration>>;
};

export type UpdateAgentToolBindingResponseBody = {
  ok: true;
  item: Awaited<ReturnType<typeof updateAgentToolBinding>>;
};

export type AgentOsStreamProcessEvent = {
  type: "process";
  payload: {
    stage: "running";
  };
};

export type AgentOsStreamDoneEvent = {
  type: "done";
  payload: RunMessageResponseBody;
};

export type AgentOsStreamErrorEvent = {
  type: "error";
  payload: {
    error: string;
  };
};

export type AgentOsStreamEvent =
  | AgentOsStreamProcessEvent
  | AgentOsStreamDoneEvent
  | AgentOsStreamErrorEvent;

export function invalidRequestResponse() {
  return Response.json(
    {
      ok: false,
      error: "invalid_request",
    } satisfies AgentOsErrorResponse,
    { status: 400 }
  );
}

export function badRequestResponse(message: string) {
  return Response.json(
    {
      ok: false,
      error: "invalid_request",
      message,
    } satisfies AgentOsErrorResponse,
    { status: 400 }
  );
}

export function unauthorizedResponse() {
  return Response.json(
    {
      error: "Unauthorized",
    } satisfies AgentOsUnauthorizedResponse,
    { status: 401 }
  );
}

export function forbiddenResponse() {
  return Response.json(
    {
      error: "Forbidden",
    } satisfies AgentOsForbiddenResponse,
    { status: 403 }
  );
}

export function notFoundResponse() {
  return Response.json(
    {
      error: "Not Found",
    } satisfies AgentOsNotFoundResponse,
    { status: 404 }
  );
}
