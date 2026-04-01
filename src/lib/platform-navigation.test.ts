import { describe, expect, it } from "bun:test";
import { getFirstPlatformHref, getPlatformNavGroups, hasPlatformAccess } from "@/lib/platform-navigation";

describe("platform navigation", () => {
  it("returns platform management links under /platform", () => {
    const hrefs = getPlatformNavGroups()
      .flatMap((group) => group.items)
      .map((item) => item.href);

    expect(hrefs).toContain("/platform");
    expect(hrefs).toContain("/platform/org-management");
    expect(hrefs).not.toContain("/console/org-management");
  });

  it("detects platform access from any admin permission", () => {
    expect(
      hasPlatformAccess({
        isSuperAdmin: false,
        canManageOrgs: false,
        canViewUsageStats: false,
        canManageIpWhitelist: false,
        canManageUsers: false,
        canManageSkills: true,
        canViewConversationStats: false,
        canViewUserUsage: false,
        canManagePlans: false,
        canViewAiUsageLogs: false,
      })
    ).toBe(true);
  });

  it("picks the first visible platform route for the current permissions", () => {
    expect(
      getFirstPlatformHref({
        isSuperAdmin: false,
        canManageOrgs: false,
        canViewUsageStats: false,
        canManageIpWhitelist: false,
        canManageUsers: true,
        canManageSkills: false,
        canViewConversationStats: false,
        canViewUserUsage: false,
        canManagePlans: false,
        canViewAiUsageLogs: false,
      })
    ).toBe("/platform");
  });
});
