type OpenApiSchema = Record<string, unknown>;

type OpenApiDocument = {
  openapi: string;
  info: {
    title: string;
    version: string;
    description: string;
  };
  paths: Record<string, unknown>;
  components: {
    securitySchemes: Record<string, unknown>;
    schemas: Record<string, OpenApiSchema>;
  };
};

function dateTimeSchema(): OpenApiSchema {
  return {
    type: "string",
    format: "date-time",
  };
}

function ref(name: string) {
  return {
    $ref: `#/components/schemas/${name}`,
  };
}

export function createAgentOsOpenApiDocument(): OpenApiDocument {
  const components = {
    securitySchemes: {
      AgentApiKey: {
        type: "http",
        scheme: "bearer",
      },
    },
    schemas: {
      AgentOsErrorResponse: {
        type: "object",
        properties: {
          ok: { type: "boolean", const: false },
          error: {
            type: "string",
            enum: ["invalid_request", "unauthorized", "forbidden", "not_found"],
          },
          message: { type: "string" },
        },
        required: ["ok", "error"],
      },
      AgentOsUnauthorizedResponse: {
        type: "object",
        properties: {
          error: { type: "string", const: "Unauthorized" },
        },
        required: ["error"],
      },
      AgentOsForbiddenResponse: {
        type: "object",
        properties: {
          error: { type: "string", const: "Forbidden" },
        },
        required: ["error"],
      },
      AgentOsNotFoundResponse: {
        type: "object",
        properties: {
          error: { type: "string", const: "Not Found" },
        },
        required: ["error"],
      },
      RunMessageRequestBody: {
        type: "object",
        properties: {
          content: { type: "string" },
        },
        required: ["content"],
      },
      AgentOsContactRecord: {
        type: "object",
        properties: {
          id: { type: "string" },
          agentId: { type: "string" },
          name: { type: "string" },
          status: { type: "string" },
          notes: {
            anyOf: [{ type: "string" }, { type: "null" }],
          },
          permissions: {
            type: "array",
            items: {
              type: "string",
              enum: [
                "chat_use_self",
                "memory_use_self",
                "task_create_self",
                "target_other_contacts",
                "view_other_contacts",
              ],
            },
          },
          metadata: {
            anyOf: [{ type: "object", additionalProperties: true }, { type: "null" }],
          },
          createdAt: dateTimeSchema(),
          updatedAt: dateTimeSchema(),
        },
        required: [
          "id",
          "agentId",
          "name",
          "status",
          "notes",
          "permissions",
          "metadata",
          "createdAt",
          "updatedAt",
        ],
      },
      AgentOsApiKeyRecord: {
        type: "object",
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          keyPrefix: { type: "string" },
          status: { type: "string" },
          lastUsedAt: { anyOf: [dateTimeSchema(), { type: "null" }] },
          expiresAt: { anyOf: [dateTimeSchema(), { type: "null" }] },
          revokedAt: { anyOf: [dateTimeSchema(), { type: "null" }] },
          createdAt: dateTimeSchema(),
          updatedAt: dateTimeSchema(),
        },
        required: [
          "id",
          "name",
          "keyPrefix",
          "status",
          "lastUsedAt",
          "expiresAt",
          "revokedAt",
          "createdAt",
          "updatedAt",
        ],
      },
      AgentOsIntegrationRecord: {
        type: "object",
        properties: {
          id: { type: "string" },
          integrationKey: { type: "string" },
          status: { type: "string" },
          installationState: { type: "string" },
          healthState: { type: "string" },
          tools: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: true,
            },
          },
        },
        required: [
          "id",
          "integrationKey",
          "status",
          "installationState",
          "healthState",
          "tools",
        ],
      },
      ListAgentIntegrationsResponseBody: {
        type: "object",
        properties: {
          ok: { type: "boolean", const: true },
          list: {
            type: "array",
            items: ref("AgentOsIntegrationRecord"),
          },
        },
        required: ["ok", "list"],
      },
      GetAgentIntegrationResponseBody: {
        type: "object",
        properties: {
          ok: { type: "boolean", const: true },
          item: ref("AgentOsIntegrationRecord"),
        },
        required: ["ok", "item"],
      },
      InstallAgentIntegrationResponseBody: {
        type: "object",
        properties: {
          ok: { type: "boolean", const: true },
          item: {
            type: "object",
            properties: {
              integrationId: { type: "string" },
            },
            required: ["integrationId"],
          },
        },
        required: ["ok", "item"],
      },
      RecheckAgentIntegrationResponseBody: {
        type: "object",
        properties: {
          ok: { type: "boolean", const: true },
          item: {
            type: "object",
            properties: {
              integrationId: { type: "string" },
              installationState: { type: "string" },
              healthState: { type: "string" },
            },
            required: ["integrationId", "installationState", "healthState"],
          },
        },
        required: ["ok", "item"],
      },
      UpdateAgentToolBindingResponseBody: {
        type: "object",
        properties: {
          ok: { type: "boolean", const: true },
          item: {
            type: "object",
            properties: {
              bindingId: { type: "string" },
            },
            required: ["bindingId"],
          },
        },
        required: ["ok", "item"],
      },
      RunMessageResponseBody: {
        type: "object",
        properties: {
          ok: { type: "boolean", const: true },
          outcome: {
            type: "object",
            additionalProperties: true,
          },
        },
        required: ["ok", "outcome"],
      },
      ListMessagesResponseBody: {
        type: "object",
        properties: {
          ok: { type: "boolean", const: true },
          messages: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: true,
            },
          },
        },
        required: ["ok", "messages"],
      },
      ListContactsResponseBody: {
        type: "object",
        properties: {
          ok: { type: "boolean", const: true },
          list: {
            type: "array",
            items: ref("AgentOsContactRecord"),
          },
        },
        required: ["ok", "list"],
      },
      ContactResponseBody: {
        type: "object",
        properties: {
          ok: { type: "boolean", const: true },
          item: ref("AgentOsContactRecord"),
        },
        required: ["ok", "item"],
      },
      ListAgentApiKeysResponseBody: {
        type: "object",
        properties: {
          ok: { type: "boolean", const: true },
          list: {
            type: "array",
            items: ref("AgentOsApiKeyRecord"),
          },
        },
        required: ["ok", "list"],
      },
      CreateAgentApiKeyResponseBody: {
        type: "object",
        properties: {
          ok: { type: "boolean", const: true },
          item: {
            type: "object",
            properties: {
              id: { type: "string" },
              plainTextKey: { type: "string" },
              keyPrefix: { type: "string" },
              expiresAt: {
                anyOf: [dateTimeSchema(), { type: "null" }],
              },
            },
            required: ["id", "plainTextKey", "keyPrefix", "expiresAt"],
          },
        },
        required: ["ok", "item"],
      },
      RevokeAgentApiKeyResponseBody: {
        type: "object",
        properties: {
          ok: { type: "boolean", const: true },
        },
        required: ["ok"],
      },
      AgentOsStreamEvent: {
        oneOf: [
          {
            type: "object",
            properties: {
              type: { type: "string", const: "process" },
              payload: {
                type: "object",
                properties: {
                  stage: { type: "string", const: "running" },
                },
                required: ["stage"],
              },
            },
            required: ["type", "payload"],
          },
          {
            type: "object",
            properties: {
              type: { type: "string", const: "done" },
              payload: ref("RunMessageResponseBody"),
            },
            required: ["type", "payload"],
          },
          {
            type: "object",
            properties: {
              type: { type: "string", const: "error" },
              payload: {
                type: "object",
                properties: {
                  error: { type: "string" },
                },
                required: ["error"],
              },
            },
            required: ["type", "payload"],
          },
        ],
      },
    },
  };

  return {
    openapi: "3.1.0",
    info: {
      title: "Agent OS HTTP API",
      version: "0.1.0",
      description:
        "OpenAPI-style schema for the currently implemented Agent OS runtime and management routes.",
    },
    paths: {
      "/api/agent-os/agents/{agentId}/contacts": {
        get: {
          summary: "List contacts",
          responses: {
            200: { description: "OK", content: { "application/json": { schema: ref("ListContactsResponseBody") } } },
            401: { description: "Unauthorized", content: { "application/json": { schema: ref("AgentOsUnauthorizedResponse") } } },
            403: { description: "Forbidden", content: { "application/json": { schema: ref("AgentOsForbiddenResponse") } } },
          },
        },
        post: {
          summary: "Create contact",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  additionalProperties: true,
                },
              },
            },
          },
          responses: {
            201: { description: "Created", content: { "application/json": { schema: ref("ContactResponseBody") } } },
            400: { description: "Invalid request", content: { "application/json": { schema: ref("AgentOsErrorResponse") } } },
            401: { description: "Unauthorized", content: { "application/json": { schema: ref("AgentOsUnauthorizedResponse") } } },
            403: { description: "Forbidden", content: { "application/json": { schema: ref("AgentOsForbiddenResponse") } } },
          },
        },
      },
      "/api/agent-os/agents/{agentId}/contacts/{contactId}": {
        get: {
          summary: "Get contact",
          responses: {
            200: { description: "OK", content: { "application/json": { schema: ref("ContactResponseBody") } } },
            401: { description: "Unauthorized", content: { "application/json": { schema: ref("AgentOsUnauthorizedResponse") } } },
            403: { description: "Forbidden", content: { "application/json": { schema: ref("AgentOsForbiddenResponse") } } },
            404: { description: "Not found", content: { "application/json": { schema: ref("AgentOsNotFoundResponse") } } },
          },
        },
        patch: {
          summary: "Update contact",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  additionalProperties: true,
                },
              },
            },
          },
          responses: {
            200: { description: "OK", content: { "application/json": { schema: ref("ContactResponseBody") } } },
            400: { description: "Invalid request", content: { "application/json": { schema: ref("AgentOsErrorResponse") } } },
            401: { description: "Unauthorized", content: { "application/json": { schema: ref("AgentOsUnauthorizedResponse") } } },
            403: { description: "Forbidden", content: { "application/json": { schema: ref("AgentOsForbiddenResponse") } } },
            404: { description: "Not found", content: { "application/json": { schema: ref("AgentOsNotFoundResponse") } } },
          },
        },
      },
      "/api/agent-os/agents/{agentId}/contacts/{contactId}/messages": {
        get: {
          summary: "List message history",
          security: [{ AgentApiKey: [] }],
          responses: {
            200: { description: "OK", content: { "application/json": { schema: ref("ListMessagesResponseBody") } } },
            401: { description: "Unauthorized", content: { "application/json": { schema: ref("AgentOsErrorResponse") } } },
          },
        },
        post: {
          summary: "Run message interaction",
          security: [{ AgentApiKey: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: ref("RunMessageRequestBody"),
              },
            },
          },
          responses: {
            200: { description: "OK", content: { "application/json": { schema: ref("RunMessageResponseBody") } } },
            400: { description: "Invalid request", content: { "application/json": { schema: ref("AgentOsErrorResponse") } } },
            401: { description: "Unauthorized", content: { "application/json": { schema: ref("AgentOsErrorResponse") } } },
          },
        },
      },
      "/api/agent-os/agents/{agentId}/contacts/{contactId}/messages/stream": {
        post: {
          summary: "Run message interaction as stream",
          security: [{ AgentApiKey: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: ref("RunMessageRequestBody"),
              },
            },
          },
          responses: {
            200: {
              description: "NDJSON stream",
              content: {
                "application/x-ndjson": {
                  schema: ref("AgentOsStreamEvent"),
                },
              },
            },
            400: { description: "Invalid request", content: { "application/json": { schema: ref("AgentOsErrorResponse") } } },
            401: { description: "Unauthorized", content: { "application/json": { schema: ref("AgentOsErrorResponse") } } },
          },
        },
      },
      "/api/agent-os/agents/{agentId}/api-keys": {
        get: {
          summary: "List agent API keys",
          responses: {
            200: { description: "OK", content: { "application/json": { schema: ref("ListAgentApiKeysResponseBody") } } },
            401: { description: "Unauthorized", content: { "application/json": { schema: ref("AgentOsUnauthorizedResponse") } } },
            403: { description: "Forbidden", content: { "application/json": { schema: ref("AgentOsForbiddenResponse") } } },
          },
        },
        post: {
          summary: "Create agent API key",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  additionalProperties: true,
                },
              },
            },
          },
          responses: {
            201: { description: "Created", content: { "application/json": { schema: ref("CreateAgentApiKeyResponseBody") } } },
            400: { description: "Invalid request", content: { "application/json": { schema: ref("AgentOsErrorResponse") } } },
            401: { description: "Unauthorized", content: { "application/json": { schema: ref("AgentOsUnauthorizedResponse") } } },
            403: { description: "Forbidden", content: { "application/json": { schema: ref("AgentOsForbiddenResponse") } } },
          },
        },
      },
      "/api/agent-os/agents/{agentId}/api-keys/{keyId}": {
        delete: {
          summary: "Revoke agent API key",
          responses: {
            200: { description: "OK", content: { "application/json": { schema: ref("RevokeAgentApiKeyResponseBody") } } },
            401: { description: "Unauthorized", content: { "application/json": { schema: ref("AgentOsUnauthorizedResponse") } } },
            403: { description: "Forbidden", content: { "application/json": { schema: ref("AgentOsForbiddenResponse") } } },
            404: { description: "Not found", content: { "application/json": { schema: ref("AgentOsNotFoundResponse") } } },
          },
        },
      },
      "/api/agent-os/agents/{agentId}/integrations": {
        get: {
          summary: "List agent integrations",
          responses: {
            200: { description: "OK", content: { "application/json": { schema: ref("ListAgentIntegrationsResponseBody") } } },
            401: { description: "Unauthorized", content: { "application/json": { schema: ref("AgentOsUnauthorizedResponse") } } },
            403: { description: "Forbidden", content: { "application/json": { schema: ref("AgentOsForbiddenResponse") } } },
          },
        },
        post: {
          summary: "Install agent integration",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    integrationKey: { type: "string" },
                    config: { type: "object", additionalProperties: true },
                  },
                  required: ["integrationKey"],
                },
              },
            },
          },
          responses: {
            201: { description: "Created", content: { "application/json": { schema: ref("InstallAgentIntegrationResponseBody") } } },
            400: { description: "Invalid request", content: { "application/json": { schema: ref("AgentOsErrorResponse") } } },
            401: { description: "Unauthorized", content: { "application/json": { schema: ref("AgentOsUnauthorizedResponse") } } },
            403: { description: "Forbidden", content: { "application/json": { schema: ref("AgentOsForbiddenResponse") } } },
          },
        },
      },
      "/api/agent-os/agents/{agentId}/integrations/{integrationId}": {
        get: {
          summary: "Get agent integration",
          responses: {
            200: { description: "OK", content: { "application/json": { schema: ref("GetAgentIntegrationResponseBody") } } },
            401: { description: "Unauthorized", content: { "application/json": { schema: ref("AgentOsUnauthorizedResponse") } } },
            403: { description: "Forbidden", content: { "application/json": { schema: ref("AgentOsForbiddenResponse") } } },
            404: { description: "Not found", content: { "application/json": { schema: ref("AgentOsNotFoundResponse") } } },
          },
        },
      },
      "/api/agent-os/agents/{agentId}/integrations/{integrationId}/recheck": {
        post: {
          summary: "Recheck agent integration",
          responses: {
            200: { description: "OK", content: { "application/json": { schema: ref("RecheckAgentIntegrationResponseBody") } } },
            401: { description: "Unauthorized", content: { "application/json": { schema: ref("AgentOsUnauthorizedResponse") } } },
            403: { description: "Forbidden", content: { "application/json": { schema: ref("AgentOsForbiddenResponse") } } },
          },
        },
      },
      "/api/agent-os/agents/{agentId}/integrations/{integrationId}/tools/{toolId}": {
        patch: {
          summary: "Update agent integration tool binding",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    status: { type: "string" },
                    executionPolicy: { type: "string" },
                    triggerPolicy: { type: "string" },
                  },
                  required: ["status", "executionPolicy", "triggerPolicy"],
                },
              },
            },
          },
          responses: {
            200: { description: "OK", content: { "application/json": { schema: ref("UpdateAgentToolBindingResponseBody") } } },
            400: { description: "Invalid request", content: { "application/json": { schema: ref("AgentOsErrorResponse") } } },
            401: { description: "Unauthorized", content: { "application/json": { schema: ref("AgentOsUnauthorizedResponse") } } },
            403: { description: "Forbidden", content: { "application/json": { schema: ref("AgentOsForbiddenResponse") } } },
          },
        },
      },
    },
    components,
  };
}
