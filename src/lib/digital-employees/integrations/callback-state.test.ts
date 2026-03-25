import { describe, expect, it } from "bun:test";

import {
  decodeManagedIntegrationCallbackState,
  encodeManagedIntegrationCallbackState,
} from "@/lib/digital-employees/integrations/callback-state";

function toBase64Url(input: string) {
  return Buffer.from(input, "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

describe("managed integration callback state", () => {
  it("encodes and decodes callback state", () => {
    const encoded = encodeManagedIntegrationCallbackState({
      integrationKey: "external_messaging",
      orgId: "org_1",
      returnTo: "/console/digital-employees/employee_1",
    }, {
      nowMs: 1_000,
      ttlMs: 5_000,
    });

    expect(decodeManagedIntegrationCallbackState(encoded, { nowMs: 2_000 })).toEqual({
      integrationKey: "external_messaging",
      orgId: "org_1",
      returnTo: "/console/digital-employees/employee_1",
    });
  });

  it("returns null for malformed callback state", () => {
    expect(decodeManagedIntegrationCallbackState("invalid")).toBeNull();
    expect(
      decodeManagedIntegrationCallbackState(
        `${toBase64Url(JSON.stringify({ orgId: "org_1" }))}.sig`
      )
    ).toBeNull();
  });

  it("returns null for tampered or expired callback state", () => {
    const encoded = encodeManagedIntegrationCallbackState(
      {
        integrationKey: "external_messaging",
        orgId: "org_1",
        returnTo: "/console/digital-employees/employee_1",
      },
      {
        nowMs: 1_000,
        ttlMs: 5_000,
      }
    );

    const [payload, signature] = encoded.split(".");
    expect(decodeManagedIntegrationCallbackState(`${payload}x.${signature}`)).toBeNull();
    expect(decodeManagedIntegrationCallbackState(encoded, { nowMs: 6_001 })).toBeNull();
  });
});
