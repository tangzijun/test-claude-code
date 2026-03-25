import { describe, expect, it } from "bun:test";
import {
  type AgentOsContactRecord,
  badRequestResponse,
  forbiddenResponse,
  invalidRequestResponse,
  notFoundResponse,
  unauthorizedResponse,
} from "./contracts";

describe("agent-os http contracts", () => {
  it("returns a stable invalid request response", async () => {
    const response = invalidRequestResponse();
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      ok: false,
      error: "invalid_request",
    });
  });

  it("returns a stable unauthorized response", async () => {
    const response = unauthorizedResponse();
    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      error: "Unauthorized",
    });
  });

  it("returns a stable forbidden response", async () => {
    const response = forbiddenResponse();
    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "Forbidden",
    });
  });

  it("returns a stable not found response", async () => {
    const response = notFoundResponse();
    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      error: "Not Found",
    });
  });

  it("returns a stable bad request response with message", async () => {
    const response = badRequestResponse("name is required");
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      ok: false,
      error: "invalid_request",
      message: "name is required",
    });
  });

  it("uses agentId in contact records", () => {
    const record: AgentOsContactRecord = {
      id: "contact_1",
      agentId: "agent_1",
      name: "Boss",
      status: "active",
      notes: null,
      permissions: ["chat_use_self"],
      metadata: null,
      createdAt: new Date("2026-03-25T00:00:00.000Z"),
      updatedAt: new Date("2026-03-25T00:00:00.000Z"),
    };

    expect(record.agentId).toBe("agent_1");
  });
});
