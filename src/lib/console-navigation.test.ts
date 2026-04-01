import { describe, expect, it } from "bun:test";
import { getConsoleNavGroups } from "@/lib/console-navigation";

describe("getConsoleNavGroups", () => {
  it("omits legacy team entrypoints from the default console navigation", () => {
    const labels = getConsoleNavGroups()
      .flatMap((group) => group.items)
      .map((item) => item.label);

    expect(labels).not.toContain("我的团队");
    expect(labels).not.toContain("团队");
    expect(labels).not.toContain("企业");
    expect(labels).not.toContain("用户");
    expect(labels).not.toContain("套餐");
    expect(labels).not.toContain("交易流水");
    expect(labels).not.toContain("使用统计");
    expect(labels).not.toContain("系统管理员");
    expect(labels).toContain("Agents");
    expect(labels).toContain("企业账户");
  });

  it("scopes the my-agent entry to the active org when provided", () => {
    const firstItem = getConsoleNavGroups("org-1")[0]?.items[0];

    expect(firstItem?.label).toBe("Agents");
    expect(firstItem?.href).toBe("/console/org-1");
  });
});
