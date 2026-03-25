import { describe, expect, it } from "bun:test";
import { createAgentOsOpenApiDocument } from "@/lib/agent-os-adapters/http/openapi";

describe("agent os openapi document", () => {
  it("describes the implemented runtime and management routes", () => {
    const document = createAgentOsOpenApiDocument();

    expect(document.openapi).toBe("3.1.0");
    expect(document.paths).toHaveProperty(
      "/api/agent-os/agents/{agentId}/contacts"
    );
    expect(document.paths).toHaveProperty(
      "/api/agent-os/agents/{agentId}/contacts/{contactId}"
    );
    expect(document.paths).toHaveProperty(
      "/api/agent-os/agents/{agentId}/contacts/{contactId}/messages"
    );
    expect(document.paths).toHaveProperty(
      "/api/agent-os/agents/{agentId}/contacts/{contactId}/messages/stream"
    );
    expect(document.paths).toHaveProperty(
      "/api/agent-os/agents/{agentId}/api-keys"
    );
    expect(document.paths).toHaveProperty(
      "/api/agent-os/agents/{agentId}/api-keys/{keyId}"
    );
    expect(document.paths).toHaveProperty(
      "/api/agent-os/agents/{agentId}/integrations"
    );
    expect(document.paths).toHaveProperty(
      "/api/agent-os/agents/{agentId}/integrations/{integrationId}"
    );
    expect(document.paths).toHaveProperty(
      "/api/agent-os/agents/{agentId}/integrations/{integrationId}/recheck"
    );
    expect(document.paths).toHaveProperty(
      "/api/agent-os/agents/{agentId}/integrations/{integrationId}/tools/{toolId}"
    );
  });

  it("publishes the main reusable schemas and security schemes", () => {
    const document = createAgentOsOpenApiDocument();
    const schemas = document.components.schemas;

    expect(document.components.securitySchemes).toEqual({
      AgentApiKey: {
        type: "http",
        scheme: "bearer",
      },
    });
    expect(schemas).toHaveProperty("RunMessageRequestBody");
    expect(schemas).toHaveProperty("AgentOsContactRecord");
    expect(schemas).toHaveProperty("AgentOsApiKeyRecord");
    expect(schemas).toHaveProperty("AgentOsIntegrationRecord");
    expect(schemas).toHaveProperty("AgentOsErrorResponse");
    expect(schemas).toHaveProperty("AgentOsStreamEvent");
  });
});
