import { describe, expect, it } from "bun:test";
import {
  createConsoleAgentOsObservabilityAdapter,
  createAgentOsOpenApiDocument,
  createAiSdkKernelModelAdapter,
  badRequestResponse,
  createDrizzleAgentOsAdapterSet,
  createInMemoryAgentOsAdapterSet,
  createInMemoryAgentOsState,
  forbiddenResponse,
  getAgentOsKernelModelConfig,
  handleListMessageHttpRequest,
  handleRunMessageHttpRequest,
  handleRunMessageStreamHttpRequest,
  invalidRequestResponse,
  logAgentOsKernelModelError,
  notFoundResponse,
  unauthorizedResponse,
} from "@/lib/agent-os-adapters";

describe("agent-os-adapters exports", () => {
  it("exports the main adapter factories", () => {
    expect(typeof createInMemoryAgentOsState).toBe("function");
    expect(typeof createInMemoryAgentOsAdapterSet).toBe("function");
    expect(typeof createDrizzleAgentOsAdapterSet).toBe("function");
    expect(typeof createAiSdkKernelModelAdapter).toBe("function");
    expect(typeof createAgentOsOpenApiDocument).toBe("function");
    expect(typeof createConsoleAgentOsObservabilityAdapter).toBe("function");
    expect(typeof getAgentOsKernelModelConfig).toBe("function");
    expect(typeof logAgentOsKernelModelError).toBe("function");
    expect(typeof handleListMessageHttpRequest).toBe("function");
    expect(typeof handleRunMessageHttpRequest).toBe("function");
    expect(typeof handleRunMessageStreamHttpRequest).toBe("function");
    expect(typeof invalidRequestResponse).toBe("function");
    expect(typeof badRequestResponse).toBe("function");
    expect(typeof unauthorizedResponse).toBe("function");
    expect(typeof forbiddenResponse).toBe("function");
    expect(typeof notFoundResponse).toBe("function");
  });
});
