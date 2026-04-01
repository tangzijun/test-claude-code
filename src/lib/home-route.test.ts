import { describe, expect, it } from "bun:test";
import { getSafePostAuthRedirect } from "@/lib/home-route";

describe("getSafePostAuthRedirect", () => {
  it("defaults to the logged-in home workspace", () => {
    expect(getSafePostAuthRedirect(null)).toBe("/");
    expect(getSafePostAuthRedirect("")).toBe("/");
  });

  it("keeps safe in-app redirects", () => {
    expect(getSafePostAuthRedirect("/invite/abc")).toBe("/invite/abc");
    expect(getSafePostAuthRedirect("/orgs/org-1/agents")).toBe(
      "/orgs/org-1/agents"
    );
  });

  it("rejects legacy chat and unsafe redirects", () => {
    expect(getSafePostAuthRedirect("/chat")).toBe("/");
    expect(getSafePostAuthRedirect("https://example.com")).toBe("/");
  });
});
