import { describe, expect, it } from "bun:test";
import { getOrgNavigationItems } from "@/lib/org-navigation";

describe("getOrgNavigationItems", () => {
  it("returns org-scoped agent and conversation links", () => {
    expect(getOrgNavigationItems("org-1", "/orgs/org-1/agents")).toEqual([
      {
        href: "/orgs/org-1/agents",
        label: "Agents",
        isActive: true,
      },
      {
        href: "/orgs/org-1/conversations",
        label: "Conversations",
        isActive: false,
      },
    ]);
  });

  it("marks nested conversation pages as active on the conversations tab", () => {
    expect(
      getOrgNavigationItems(
        "org-1",
        "/orgs/org-1/conversations/conversation-1"
      )
    ).toEqual([
      {
        href: "/orgs/org-1/agents",
        label: "Agents",
        isActive: false,
      },
      {
        href: "/orgs/org-1/conversations",
        label: "Conversations",
        isActive: true,
      },
    ]);
  });
});
