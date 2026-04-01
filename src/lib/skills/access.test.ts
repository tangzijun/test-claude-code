import { describe, expect, it } from "bun:test";
import { isSkillAccessibleByUser } from "@/lib/skills/access";

describe("isSkillAccessibleByUser", () => {
  it("returns true when the user owns the skill", () => {
    expect(
      isSkillAccessibleByUser(
        { userId: "user-1" },
        "user-1"
      )
    ).toBe(true);
  });

  it("returns false when the skill belongs to another user", () => {
    expect(
      isSkillAccessibleByUser(
        { userId: "user-2" },
        "user-1"
      )
    ).toBe(false);
  });
});
