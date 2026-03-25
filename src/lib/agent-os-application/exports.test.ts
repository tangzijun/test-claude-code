import { describe, expect, it } from "bun:test";
import {
  installAgentIntegration,
  listAgentIntegrations,
  listMessageInteractionHistory,
  recheckAgentIntegration,
  runMessageInteraction,
  updateAgentToolBinding,
} from "@/lib/agent-os-application";
import type { AgentOsManagedIntegrationsPort } from "@/lib/agent-os-application";
import type { AgentOsObservabilityPort } from "@/lib/agent-os-application/ports/agent-os-observability-port";

describe("agent-os-application exports", () => {
  it("exports the main use cases and observability port types", () => {
    expect(typeof runMessageInteraction).toBe("function");
    expect(typeof listMessageInteractionHistory).toBe("function");
    expect(typeof listAgentIntegrations).toBe("function");
    expect(typeof installAgentIntegration).toBe("function");
    expect(typeof recheckAgentIntegration).toBe("function");
    expect(typeof updateAgentToolBinding).toBe("function");

    const _port: AgentOsObservabilityPort = {
      recordKernelModelFallback() {
        return undefined;
      },
    };

    expect(typeof _port.recordKernelModelFallback).toBe("function");

    const _managedPort: AgentOsManagedIntegrationsPort = {
      listAgentIntegrations: async () => [],
      installAgentIntegration: async () => ({ integrationId: "integration_1" }),
    };

    expect(typeof _managedPort.listAgentIntegrations).toBe("function");
  });
});
