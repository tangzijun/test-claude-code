import { describe, expect, test } from "bun:test";
import { resolveTrustedOrigins } from "@/lib/auth-config";

describe("resolveTrustedOrigins", () => {
  test("adds both localhost and 127.0.0.1 for local development urls", () => {
    expect(
      resolveTrustedOrigins({
        betterAuthUrl: "http://localhost:3008",
      })
    ).toEqual(["http://localhost:3008", "http://127.0.0.1:3008"]);
  });

  test("keeps non-local origins as-is", () => {
    expect(
      resolveTrustedOrigins({
        trustedOrigins: "https://skills.example.com, https://admin.example.com",
      })
    ).toEqual(["https://skills.example.com", "https://admin.example.com"]);
  });

  test("includes the current request origin when it differs from configured local ports", () => {
    expect(
      resolveTrustedOrigins({
        trustedOrigins: "http://localhost:3000,http://localhost:3001",
        requestOrigin: "http://localhost:3008",
      })
    ).toEqual([
      "http://localhost:3000",
      "http://127.0.0.1:3000",
      "http://localhost:3001",
      "http://127.0.0.1:3001",
      "http://localhost:3008",
      "http://127.0.0.1:3008",
    ]);
  });

  test("ignores invalid origins and falls back to local dev default", () => {
    expect(
      resolveTrustedOrigins({
        trustedOrigins: "not-a-url",
      })
    ).toEqual([]);
  });
});
